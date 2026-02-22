from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, UploadFile, File
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict
import uuid
from datetime import datetime, timezone, timedelta
import httpx
import base64
from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Stripe setup
STRIPE_API_KEY = os.environ.get('STRIPE_API_KEY')

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Constants - Fixed pricing (security: never accept from frontend)
FREE_MESSAGE_LIMIT = 5
PREMIUM_PACKAGES = {
    "monthly": {"price": 20.00, "duration_days": 30, "name": "Premium Monthly"},
    "yearly": {"price": 180.00, "duration_days": 365, "name": "Premium Yearly"}
}

# =============== Models ===============

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    auth_provider: str = "google"
    is_premium: bool = False
    message_count: int = 0
    premium_expires_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserSession(BaseModel):
    model_config = ConfigDict(extra="ignore")
    session_id: str
    user_id: str
    session_token: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Conversation(BaseModel):
    model_config = ConfigDict(extra="ignore")
    conversation_id: str = Field(default_factory=lambda: f"conv_{uuid.uuid4().hex[:12]}")
    user_id: str
    title: str = "New Conversation"
    target_username: str = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Message(BaseModel):
    model_config = ConfigDict(extra="ignore")
    message_id: str = Field(default_factory=lambda: f"msg_{uuid.uuid4().hex[:12]}")
    conversation_id: str
    role: str
    content: str
    natural_version: Optional[str] = None
    professional_version: Optional[str] = None
    selected_version: Optional[str] = None
    wechat_status: Optional[str] = None
    image_url: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# =============== Request/Response Models ===============

class SessionRequest(BaseModel):
    session_id: str

class GenerateMessageRequest(BaseModel):
    target_username: str
    message_intent: str
    conversation_id: Optional[str] = None
    image_base64: Optional[str] = None

class GeneratedMessage(BaseModel):
    natural_version: str
    professional_version: str
    conversation_id: str
    message_id: str

class SelectVersionRequest(BaseModel):
    message_id: str
    selected_version: str

class SendToWeChatRequest(BaseModel):
    message_id: str
    target_username: str

class ConversationCreate(BaseModel):
    title: Optional[str] = "New Conversation"
    target_username: Optional[str] = ""

class ProductSearchRequest(BaseModel):
    query: str
    category: Optional[str] = None

class CreateCheckoutRequest(BaseModel):
    package_id: str  # "monthly" or "yearly"
    origin_url: str  # Frontend origin URL

class CheckoutStatusRequest(BaseModel):
    session_id: str

# =============== Auth Helpers ===============

async def get_current_user(request: Request) -> User:
    session_token = request.cookies.get("session_token")
    
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header.split(" ")[1]
    
    if not session_token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    session_doc = await db.user_sessions.find_one(
        {"session_token": session_token},
        {"_id": 0}
    )
    
    if not session_doc:
        raise HTTPException(status_code=401, detail="Invalid session")
    
    expires_at = session_doc["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")
    
    user_doc = await db.users.find_one(
        {"user_id": session_doc["user_id"]},
        {"_id": 0}
    )
    
    if not user_doc:
        raise HTTPException(status_code=401, detail="User not found")
    
    return User(**user_doc)

async def check_message_limit(user: User):
    if user.is_premium:
        if user.premium_expires_at:
            expires_at = user.premium_expires_at
            if isinstance(expires_at, str):
                expires_at = datetime.fromisoformat(expires_at)
            if expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            if expires_at > datetime.now(timezone.utc):
                return True
    
    if user.message_count >= FREE_MESSAGE_LIMIT:
        raise HTTPException(
            status_code=403, 
            detail=f"Free limit reached. Upgrade to Premium for unlimited messages."
        )
    return True

# =============== Auth Routes ===============

@api_router.post("/auth/session")
async def exchange_session(request: SessionRequest, response: Response):
    try:
        async with httpx.AsyncClient() as http_client:
            auth_response = await http_client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": request.session_id}
            )
            
            if auth_response.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session")
            
            auth_data = auth_response.json()
    except httpx.RequestError:
        raise HTTPException(status_code=500, detail="Auth service unavailable")
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    session_token = auth_data.get("session_token", f"sess_{uuid.uuid4().hex}")
    
    existing_user = await db.users.find_one({"email": auth_data["email"]}, {"_id": 0})
    
    if existing_user:
        user_id = existing_user["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {
                "name": auth_data["name"],
                "picture": auth_data.get("picture"),
            }}
        )
    else:
        new_user = {
            "user_id": user_id,
            "email": auth_data["email"],
            "name": auth_data["name"],
            "picture": auth_data.get("picture"),
            "auth_provider": "google",
            "is_premium": False,
            "message_count": 0,
            "premium_expires_at": None,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(new_user)
    
    session_doc = {
        "session_id": f"sess_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.user_sessions.insert_one(session_doc)
    
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=7 * 24 * 60 * 60,
        path="/"
    )
    
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return user_doc

@api_router.post("/auth/mock-login")
async def mock_login(response: Response, provider: str = "wechat"):
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    session_token = f"mock_sess_{uuid.uuid4().hex}"
    
    mock_user = {
        "user_id": user_id,
        "email": f"mock_{provider}_{uuid.uuid4().hex[:6]}@example.com",
        "name": f"Mock {provider.title()} User",
        "picture": None,
        "auth_provider": provider,
        "is_premium": False,
        "message_count": 0,
        "premium_expires_at": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(mock_user)
    
    session_doc = {
        "session_id": f"sess_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.user_sessions.insert_one(session_doc)
    
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=7 * 24 * 60 * 60,
        path="/"
    )
    
    return {
        "user_id": user_id, 
        "name": mock_user["name"], 
        "email": mock_user["email"], 
        "auth_provider": provider,
        "is_premium": False,
        "message_count": 0
    }

@api_router.get("/auth/me")
async def get_me(user: User = Depends(get_current_user)):
    return {
        "user_id": user.user_id,
        "email": user.email,
        "name": user.name,
        "picture": user.picture,
        "auth_provider": user.auth_provider,
        "is_premium": user.is_premium,
        "message_count": user.message_count,
        "message_limit": FREE_MESSAGE_LIMIT,
        "premium_expires_at": user.premium_expires_at.isoformat() if user.premium_expires_at else None
    }

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    session_token = request.cookies.get("session_token")
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie(key="session_token", path="/")
    return {"message": "Logged out successfully"}

# =============== Stripe Payment Routes ===============

@api_router.get("/payments/packages")
async def get_packages():
    """Get available subscription packages"""
    return {
        "packages": [
            {
                "id": "monthly",
                "name": "Premium Monthly",
                "price": 20.00,
                "currency": "USD",
                "duration": "30 days",
                "features": [
                    "Unlimited messages",
                    "Image upload & analysis",
                    "Product search",
                    "Supplier WeChat discovery"
                ]
            },
            {
                "id": "yearly",
                "name": "Premium Yearly",
                "price": 180.00,
                "currency": "USD",
                "duration": "365 days",
                "save": "25%",
                "features": [
                    "Unlimited messages",
                    "Image upload & analysis",
                    "Product search",
                    "Supplier WeChat discovery",
                    "Priority support"
                ]
            }
        ]
    }

@api_router.post("/payments/create-checkout")
async def create_checkout(data: CreateCheckoutRequest, request: Request, user: User = Depends(get_current_user)):
    """Create Stripe checkout session"""
    
    # Validate package (security: amount comes from server, not client)
    if data.package_id not in PREMIUM_PACKAGES:
        raise HTTPException(status_code=400, detail="Invalid package")
    
    package = PREMIUM_PACKAGES[data.package_id]
    
    if not STRIPE_API_KEY:
        raise HTTPException(status_code=500, detail="Payment service not configured")
    
    # Build URLs from frontend origin (not hardcoded)
    success_url = f"{data.origin_url}/payment/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{data.origin_url}/dashboard"
    
    # Initialize Stripe
    host_url = str(request.base_url)
    webhook_url = f"{host_url}api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    
    # Create checkout session
    checkout_request = CheckoutSessionRequest(
        amount=package["price"],
        currency="usd",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            "user_id": user.user_id,
            "user_email": user.email,
            "package_id": data.package_id,
            "package_name": package["name"]
        }
    )
    
    try:
        session: CheckoutSessionResponse = await stripe_checkout.create_checkout_session(checkout_request)
        
        # Create payment transaction record BEFORE redirect
        transaction = {
            "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
            "session_id": session.session_id,
            "user_id": user.user_id,
            "user_email": user.email,
            "package_id": data.package_id,
            "amount": package["price"],
            "currency": "USD",
            "payment_status": "pending",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.payment_transactions.insert_one(transaction)
        
        return {
            "checkout_url": session.url,
            "session_id": session.session_id
        }
    except Exception as e:
        logger.error(f"Stripe checkout error: {e}")
        raise HTTPException(status_code=500, detail="Failed to create checkout session")

@api_router.get("/payments/status/{session_id}")
async def get_payment_status(session_id: str, user: User = Depends(get_current_user)):
    """Check payment status and activate premium if paid"""
    
    if not STRIPE_API_KEY:
        raise HTTPException(status_code=500, detail="Payment service not configured")
    
    # Find transaction
    transaction = await db.payment_transactions.find_one(
        {"session_id": session_id, "user_id": user.user_id},
        {"_id": 0}
    )
    
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    # If already processed, return status
    if transaction.get("payment_status") == "paid":
        return {
            "status": "complete",
            "payment_status": "paid",
            "message": "Payment already processed"
        }
    
    # Check with Stripe
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url="")
    
    try:
        status: CheckoutStatusResponse = await stripe_checkout.get_checkout_status(session_id)
        
        # Update transaction
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {
                "payment_status": status.payment_status,
                "stripe_status": status.status,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        
        # If paid, activate premium (only once)
        if status.payment_status == "paid":
            # Check if not already activated for this session
            existing_activation = await db.payment_transactions.find_one({
                "session_id": session_id,
                "activated": True
            })
            
            if not existing_activation:
                # Activate premium
                package_id = transaction.get("package_id", "monthly")
                duration_days = PREMIUM_PACKAGES.get(package_id, {}).get("duration_days", 30)
                expires_at = datetime.now(timezone.utc) + timedelta(days=duration_days)
                
                await db.users.update_one(
                    {"user_id": user.user_id},
                    {"$set": {
                        "is_premium": True,
                        "premium_expires_at": expires_at.isoformat()
                    }}
                )
                
                # Mark as activated
                await db.payment_transactions.update_one(
                    {"session_id": session_id},
                    {"$set": {"activated": True}}
                )
                
                logger.info(f"Premium activated for user {user.user_id}")
        
        return {
            "status": status.status,
            "payment_status": status.payment_status,
            "amount": status.amount_total / 100,  # Convert from cents
            "currency": status.currency
        }
    except Exception as e:
        logger.error(f"Payment status check error: {e}")
        raise HTTPException(status_code=500, detail="Failed to check payment status")

@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    """Handle Stripe webhooks"""
    try:
        body = await request.body()
        signature = request.headers.get("Stripe-Signature")
        
        if not STRIPE_API_KEY:
            return {"received": True}
        
        stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url="")
        webhook_response = await stripe_checkout.handle_webhook(body, signature)
        
        if webhook_response.payment_status == "paid":
            # Find and update transaction
            session_id = webhook_response.session_id
            transaction = await db.payment_transactions.find_one(
                {"session_id": session_id},
                {"_id": 0}
            )
            
            if transaction and not transaction.get("activated"):
                user_id = transaction.get("user_id")
                package_id = transaction.get("package_id", "monthly")
                duration_days = PREMIUM_PACKAGES.get(package_id, {}).get("duration_days", 30)
                expires_at = datetime.now(timezone.utc) + timedelta(days=duration_days)
                
                await db.users.update_one(
                    {"user_id": user_id},
                    {"$set": {
                        "is_premium": True,
                        "premium_expires_at": expires_at.isoformat()
                    }}
                )
                
                await db.payment_transactions.update_one(
                    {"session_id": session_id},
                    {"$set": {
                        "payment_status": "paid",
                        "activated": True,
                        "updated_at": datetime.now(timezone.utc).isoformat()
                    }}
                )
                
                logger.info(f"Webhook: Premium activated for user {user_id}")
        
        return {"received": True}
    except Exception as e:
        logger.error(f"Webhook error: {e}")
        return {"received": True}

@api_router.get("/subscription/status")
async def get_subscription_status(user: User = Depends(get_current_user)):
    return {
        "is_premium": user.is_premium,
        "message_count": user.message_count,
        "message_limit": FREE_MESSAGE_LIMIT if not user.is_premium else None,
        "messages_remaining": max(0, FREE_MESSAGE_LIMIT - user.message_count) if not user.is_premium else None,
        "premium_expires_at": user.premium_expires_at.isoformat() if user.premium_expires_at else None,
        "packages": PREMIUM_PACKAGES
    }

# =============== Conversation Routes ===============

@api_router.get("/conversations")
async def get_conversations(user: User = Depends(get_current_user)):
    conversations = await db.conversations.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("updated_at", -1).to_list(100)
    return conversations

@api_router.post("/conversations")
async def create_conversation(data: ConversationCreate, user: User = Depends(get_current_user)):
    conv = Conversation(
        user_id=user.user_id,
        title=data.title or "New Conversation",
        target_username=data.target_username or ""
    )
    conv_dict = conv.model_dump()
    conv_dict["created_at"] = conv_dict["created_at"].isoformat()
    conv_dict["updated_at"] = conv_dict["updated_at"].isoformat()
    await db.conversations.insert_one(conv_dict)
    return {k: v for k, v in conv_dict.items() if k != "_id"}

@api_router.get("/conversations/{conversation_id}")
async def get_conversation(conversation_id: str, user: User = Depends(get_current_user)):
    conv = await db.conversations.find_one(
        {"conversation_id": conversation_id, "user_id": user.user_id},
        {"_id": 0}
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    
    messages = await db.messages.find(
        {"conversation_id": conversation_id},
        {"_id": 0}
    ).sort("created_at", 1).to_list(1000)
    
    return {"conversation": conv, "messages": messages}

@api_router.delete("/conversations/{conversation_id}")
async def delete_conversation(conversation_id: str, user: User = Depends(get_current_user)):
    result = await db.conversations.delete_one(
        {"conversation_id": conversation_id, "user_id": user.user_id}
    )
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Conversation not found")
    
    await db.messages.delete_many({"conversation_id": conversation_id})
    return {"message": "Conversation deleted"}

# =============== AI Message Generation ===============

@api_router.post("/generate-message", response_model=GeneratedMessage)
async def generate_message(data: GenerateMessageRequest, user: User = Depends(get_current_user)):
    await check_message_limit(user)
    
    conversation_id = data.conversation_id
    if not conversation_id:
        conv = Conversation(
            user_id=user.user_id,
            title=f"Chat with {data.target_username}",
            target_username=data.target_username
        )
        conv_dict = conv.model_dump()
        conv_dict["created_at"] = conv_dict["created_at"].isoformat()
        conv_dict["updated_at"] = conv_dict["updated_at"].isoformat()
        await db.conversations.insert_one(conv_dict)
        conversation_id = conv.conversation_id
    else:
        await db.conversations.update_one(
            {"conversation_id": conversation_id},
            {"$set": {
                "updated_at": datetime.now(timezone.utc).isoformat(),
                "target_username": data.target_username
            }}
        )
    
    user_msg = Message(
        conversation_id=conversation_id,
        role="user",
        content=f"To: {data.target_username}\n\nIntent: {data.message_intent}",
        image_url=data.image_base64[:100] if data.image_base64 else None
    )
    user_msg_dict = user_msg.model_dump()
    user_msg_dict["created_at"] = user_msg_dict["created_at"].isoformat()
    await db.messages.insert_one(user_msg_dict)
    
    try:
        api_key = os.environ.get("EMERGENT_LLM_KEY")
        if not api_key:
            raise HTTPException(status_code=500, detail="LLM API key not configured")
        
        system_prompt = """You are an expert multilingual business communication assistant specializing in WeChat messaging for international trade and negotiations. 

Generate TWO versions of a message:
1. NATURAL VERSION: Friendly and conversational
2. PROFESSIONAL VERSION: Formal and business-appropriate

Respond in JSON format:
{"natural": "message here", "professional": "message here"}"""

        chat = LlmChat(
            api_key=api_key,
            session_id=f"gen_{uuid.uuid4().hex[:8]}",
            system_message=system_prompt
        ).with_model("openai", "gpt-5.2")
        
        prompt = f"""Generate two versions of a WeChat message.
Recipient: {data.target_username}
Intent: {data.message_intent}
Respond in JSON format."""

        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        import json
        try:
            if "```json" in response:
                response = response.split("```json")[1].split("```")[0]
            elif "```" in response:
                response = response.split("```")[1].split("```")[0]
            versions = json.loads(response.strip())
            natural_version = versions.get("natural", "")
            professional_version = versions.get("professional", "")
        except json.JSONDecodeError:
            lines = response.split("\n\n")
            natural_version = lines[0] if len(lines) > 0 else response
            professional_version = lines[1] if len(lines) > 1 else response
            
    except Exception as e:
        logger.error(f"AI generation error: {e}")
        natural_version = f"Hi {data.target_username}, {data.message_intent}"
        professional_version = f"Dear {data.target_username}, {data.message_intent}"
    
    ai_msg = Message(
        conversation_id=conversation_id,
        role="assistant",
        content="Generated message versions",
        natural_version=natural_version,
        professional_version=professional_version,
        wechat_status="pending"
    )
    ai_msg_dict = ai_msg.model_dump()
    ai_msg_dict["created_at"] = ai_msg_dict["created_at"].isoformat()
    await db.messages.insert_one(ai_msg_dict)
    
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$inc": {"message_count": 1}}
    )
    
    return GeneratedMessage(
        natural_version=natural_version,
        professional_version=professional_version,
        conversation_id=conversation_id,
        message_id=ai_msg.message_id
    )

@api_router.post("/select-version")
async def select_version(data: SelectVersionRequest, user: User = Depends(get_current_user)):
    result = await db.messages.update_one(
        {"message_id": data.message_id},
        {"$set": {"selected_version": data.selected_version}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Message not found")
    return {"message": "Version selected", "selected": data.selected_version}

# =============== Product Search Routes (Premium Feature) ===============

@api_router.post("/products/search")
async def search_products(data: ProductSearchRequest, user: User = Depends(get_current_user)):
    if not user.is_premium:
        raise HTTPException(status_code=403, detail="Premium feature")
    
    mock_products = [
        {
            "product_id": f"prod_{uuid.uuid4().hex[:8]}",
            "name": f"{data.query} - High Quality",
            "description": f"Professional grade {data.query}",
            "category": data.category or "General",
            "image_url": "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400",
            "manufacturers": [
                {
                    "company_name": "Shenzhen Tech Co., Ltd",
                    "wechat_id": "sz_tech_official",
                    "location": "Shenzhen, China",
                    "rating": 4.8,
                    "verified": True
                }
            ],
            "min_order": 100,
            "price_range": "$5-15 per unit"
        }
    ]
    
    return {"query": data.query, "results": mock_products, "total": len(mock_products)}

@api_router.get("/products/categories")
async def get_product_categories(user: User = Depends(get_current_user)):
    categories = [
        {"id": "electronics", "name": "Electronics", "icon": "cpu"},
        {"id": "clothing", "name": "Clothing", "icon": "shirt"},
        {"id": "home", "name": "Home & Garden", "icon": "home"},
        {"id": "beauty", "name": "Beauty", "icon": "heart"}
    ]
    return categories

# =============== WeChat Simulation ===============

@api_router.post("/wechat/send")
async def send_to_wechat(data: SendToWeChatRequest, user: User = Depends(get_current_user)):
    message = await db.messages.find_one({"message_id": data.message_id}, {"_id": 0})
    if not message:
        raise HTTPException(status_code=404, detail="Message not found")
    
    selected = message.get("selected_version", "natural")
    content = message.get("natural_version") if selected == "natural" else message.get("professional_version")
    
    await db.messages.update_one(
        {"message_id": data.message_id},
        {"$set": {"wechat_status": "sent"}}
    )
    
    sent_record = {
        "sent_id": f"sent_{uuid.uuid4().hex[:12]}",
        "user_id": user.user_id,
        "message_id": data.message_id,
        "target_username": data.target_username,
        "content": content,
        "sent_at": datetime.now(timezone.utc).isoformat(),
        "status": "simulated"
    }
    await db.sent_messages.insert_one(sent_record)
    
    return {"success": True, "message": "Sent to WeChat (simulated)"}

# =============== Root Route ===============

@api_router.get("/")
async def root():
    return {"message": "MessageCraft API", "version": "2.0.0"}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
