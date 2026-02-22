from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, UploadFile, File
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import httpx
import base64
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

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

# Constants
FREE_MESSAGE_LIMIT = 5
PREMIUM_PRICE = 20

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

class Product(BaseModel):
    model_config = ConfigDict(extra="ignore")
    product_id: str = Field(default_factory=lambda: f"prod_{uuid.uuid4().hex[:12]}")
    name: str
    description: str
    category: str
    image_url: Optional[str] = None
    manufacturers: List[dict] = []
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

class UpgradeToPremiumRequest(BaseModel):
    payment_method: str = "card"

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
    """Check if user can send more messages"""
    if user.is_premium:
        # Check if premium is still valid
        if user.premium_expires_at:
            expires_at = user.premium_expires_at
            if isinstance(expires_at, str):
                expires_at = datetime.fromisoformat(expires_at)
            if expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            if expires_at > datetime.now(timezone.utc):
                return True
    
    # Free user - check message count
    if user.message_count >= FREE_MESSAGE_LIMIT:
        raise HTTPException(
            status_code=403, 
            detail=f"Free limit reached. Upgrade to Premium for unlimited messages. You've used {user.message_count}/{FREE_MESSAGE_LIMIT} messages."
        )
    return True

# =============== Auth Routes ===============

@api_router.post("/auth/session")
async def exchange_session(request: SessionRequest, response: Response):
    try:
        async with httpx.AsyncClient() as client:
            auth_response = await client.get(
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

# =============== Subscription Routes ===============

@api_router.post("/subscription/upgrade")
async def upgrade_to_premium(data: UpgradeToPremiumRequest, user: User = Depends(get_current_user)):
    """Simulate premium upgrade (in production, integrate with Stripe)"""
    
    # SIMULATED PAYMENT - In production, use Stripe/PayPal
    expires_at = datetime.now(timezone.utc) + timedelta(days=30)
    
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": {
            "is_premium": True,
            "premium_expires_at": expires_at.isoformat()
        }}
    )
    
    # Record payment
    payment_record = {
        "payment_id": f"pay_{uuid.uuid4().hex[:12]}",
        "user_id": user.user_id,
        "amount": PREMIUM_PRICE,
        "currency": "USD",
        "status": "completed",
        "payment_method": data.payment_method,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.payments.insert_one(payment_record)
    
    return {
        "success": True,
        "message": "Upgraded to Premium!",
        "expires_at": expires_at.isoformat(),
        "price": PREMIUM_PRICE
    }

@api_router.get("/subscription/status")
async def get_subscription_status(user: User = Depends(get_current_user)):
    return {
        "is_premium": user.is_premium,
        "message_count": user.message_count,
        "message_limit": FREE_MESSAGE_LIMIT if not user.is_premium else None,
        "messages_remaining": max(0, FREE_MESSAGE_LIMIT - user.message_count) if not user.is_premium else None,
        "premium_expires_at": user.premium_expires_at.isoformat() if user.premium_expires_at else None,
        "premium_price": PREMIUM_PRICE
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
    # Check message limit for free users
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

Your task is to generate TWO versions of a message based on the user's intent:

1. NATURAL VERSION: A clear, friendly, and conversational message that sounds human and approachable.

2. PROFESSIONAL VERSION: A formal, business-appropriate message that maintains professionalism while being persuasive.

Respond in JSON format:
{
  "natural": "your natural message here",
  "professional": "your professional message here"
}"""

        chat = LlmChat(
            api_key=api_key,
            session_id=f"gen_{uuid.uuid4().hex[:8]}",
            system_message=system_prompt
        ).with_model("openai", "gpt-5.2")
        
        prompt = f"""Generate two versions of a WeChat message.

Recipient: {data.target_username}
Message Intent: {data.message_intent}

Please provide both natural and professional versions in JSON format."""

        if data.image_base64:
            prompt += "\n\nNote: User has attached an image of a product they're discussing."
        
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
        professional_version = f"Dear {data.target_username}, I hope this message finds you well. {data.message_intent} I look forward to your response."
    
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
    
    # Increment message count for free users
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
    """Search for products and find manufacturers - Premium feature"""
    if not user.is_premium:
        raise HTTPException(
            status_code=403, 
            detail="Product search is a Premium feature. Upgrade to access."
        )
    
    # SIMULATED product search - In production, integrate with Alibaba/Made-in-China API
    mock_products = [
        {
            "product_id": f"prod_{uuid.uuid4().hex[:8]}",
            "name": f"{data.query} - High Quality",
            "description": f"Professional grade {data.query} for business use",
            "category": data.category or "General",
            "image_url": "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400",
            "manufacturers": [
                {
                    "company_name": "Shenzhen Tech Co., Ltd",
                    "wechat_id": "sz_tech_official",
                    "location": "Shenzhen, China",
                    "rating": 4.8,
                    "verified": True
                },
                {
                    "company_name": "Guangzhou Supply Chain",
                    "wechat_id": "gz_supply_2024",
                    "location": "Guangzhou, China",
                    "rating": 4.5,
                    "verified": True
                }
            ],
            "min_order": 100,
            "price_range": "$5-15 per unit"
        },
        {
            "product_id": f"prod_{uuid.uuid4().hex[:8]}",
            "name": f"{data.query} - Economy Version",
            "description": f"Cost-effective {data.query} solution",
            "category": data.category or "General",
            "image_url": "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400",
            "manufacturers": [
                {
                    "company_name": "Yiwu Trading Corp",
                    "wechat_id": "yiwu_trade_co",
                    "location": "Yiwu, China",
                    "rating": 4.2,
                    "verified": True
                }
            ],
            "min_order": 500,
            "price_range": "$1-5 per unit"
        }
    ]
    
    return {
        "query": data.query,
        "results": mock_products,
        "total": len(mock_products)
    }

@api_router.get("/products/categories")
async def get_product_categories(user: User = Depends(get_current_user)):
    """Get product categories"""
    categories = [
        {"id": "electronics", "name": "Electronics", "icon": "cpu"},
        {"id": "clothing", "name": "Clothing & Apparel", "icon": "shirt"},
        {"id": "home", "name": "Home & Garden", "icon": "home"},
        {"id": "beauty", "name": "Beauty & Health", "icon": "heart"},
        {"id": "toys", "name": "Toys & Games", "icon": "gamepad"},
        {"id": "sports", "name": "Sports & Outdoors", "icon": "trophy"},
        {"id": "auto", "name": "Auto Parts", "icon": "car"},
        {"id": "industrial", "name": "Industrial Equipment", "icon": "factory"}
    ]
    return categories

# =============== Image Upload (Premium Feature) ===============

@api_router.post("/upload/image")
async def upload_image(file: UploadFile = File(...), user: User = Depends(get_current_user)):
    """Upload image for product analysis - Premium feature"""
    if not user.is_premium:
        raise HTTPException(
            status_code=403, 
            detail="Image upload is a Premium feature. Upgrade to access."
        )
    
    contents = await file.read()
    base64_image = base64.b64encode(contents).decode('utf-8')
    
    # Store image reference
    image_record = {
        "image_id": f"img_{uuid.uuid4().hex[:12]}",
        "user_id": user.user_id,
        "filename": file.filename,
        "content_type": file.content_type,
        "size": len(contents),
        "base64_preview": base64_image[:100],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.images.insert_one(image_record)
    
    return {
        "image_id": image_record["image_id"],
        "filename": file.filename,
        "base64": base64_image
    }

# =============== WeChat Simulation Routes ===============

@api_router.post("/wechat/send")
async def send_to_wechat(data: SendToWeChatRequest, user: User = Depends(get_current_user)):
    message = await db.messages.find_one(
        {"message_id": data.message_id},
        {"_id": 0}
    )
    
    if not message:
        raise HTTPException(status_code=404, detail="Message not found")
    
    selected = message.get("selected_version", "natural")
    content = message.get("natural_version") if selected == "natural" else message.get("professional_version")
    
    logger.info(f"[WeChat Simulation] Sending to {data.target_username}: {content[:50]}...")
    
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
    
    return {
        "success": True,
        "message": "Message sent to WeChat (simulated)",
        "sent_id": sent_record["sent_id"],
        "target": data.target_username
    }

@api_router.get("/wechat/sent-history")
async def get_sent_history(user: User = Depends(get_current_user)):
    history = await db.sent_messages.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("sent_at", -1).to_list(100)
    return history

# =============== Root Route ===============

@api_router.get("/")
async def root():
    return {"message": "WeChat AI Negotiator API", "version": "2.0.0"}

# Include the router in the main app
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
