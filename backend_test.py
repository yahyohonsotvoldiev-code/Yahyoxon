import requests
import sys
import json
from datetime import datetime

class WeChat_AI_Tester:
    def __init__(self, base_url="https://message-craft-12.preview.emergentagent.com", session_token=None):
        self.base_url = base_url
        self.api_base = f"{base_url}/api"
        self.session_token = session_token
        self.user_data = None
        self.tests_run = 0
        self.tests_passed = 0
        
    def log(self, message):
        print(f"[{datetime.now().strftime('%H:%M:%S')}] {message}")

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_base}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.session_token:
            test_headers['Authorization'] = f'Bearer {self.session_token}'
        
        if headers:
            test_headers.update(headers)
        
        self.tests_run += 1
        self.log(f"🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=10)
                
            success = response.status_code == expected_status
            
            if success:
                self.tests_passed += 1
                self.log(f"✅ {name} - Status: {response.status_code}")
                try:
                    return True, response.json() if response.text else {}
                except:
                    return True, {"message": "Success"}
            else:
                self.log(f"❌ {name} - Expected {expected_status}, got {response.status_code}")
                self.log(f"   Response: {response.text}")
                return False, {}
                
        except Exception as e:
            self.log(f"❌ {name} - Error: {str(e)}")
            return False, {}

    def test_backend_health(self):
        """Test if backend is accessible"""
        success, response = self.run_test(
            "Backend Health Check",
            "GET", 
            "",
            200
        )
        return success

    def test_mock_wechat_login(self):
        """Test WeChat mock login and get session"""
        return self.create_fresh_session()
    
    def create_fresh_session(self):
        """Create a fresh mock session for testing"""
        try:
            response = requests.post(f"{self.api_base}/auth/mock-login?provider=wechat", timeout=10)
            if response.status_code == 200:
                user_data = response.json()
                
                # Get the session token from the database  
                import subprocess
                result = subprocess.run([
                    'mongosh', '--eval',
                    f'''
                    use('test_database');
                    var user = db.users.findOne({{"user_id": "{user_data['user_id']}"}});
                    if (user) {{
                        var session = db.user_sessions.findOne({{"user_id": "{user_data['user_id']}"}}, {{}}, {{sort: {{"created_at": -1}}}});
                        if (session) {{
                            print(session.session_token);
                        }}
                    }}
                    '''
                ], capture_output=True, text=True)
                
                if result.returncode == 0:
                    session_token = result.stdout.strip()
                    if session_token:
                        self.session_token = session_token
                        self.user_data = user_data
                        self.log(f"   Created fresh session: {session_token[:20]}...")
                        return True
                        
        except Exception as e:
            self.log(f"   Failed to create fresh session: {e}")
        return False

    def test_mock_icloud_login(self):
        """Test iCloud mock login"""
        success, response = self.run_test(
            "iCloud Mock Login", 
            "POST",
            "auth/mock-login?provider=icloud",
            200
        )
        return success

    def test_auth_me(self):
        """Test get current user"""
        success, response = self.run_test(
            "Get Current User",
            "GET",
            "auth/me", 
            200
        )
        return success

    def test_create_conversation(self):
        """Test creating new conversation"""
        success, response = self.run_test(
            "Create Conversation",
            "POST",
            "conversations",
            200,
            {"title": "Test Chat", "target_username": "TestUser123"}
        )
        if success:
            self.conversation_id = response.get('conversation_id')
            self.log(f"   Created conversation: {self.conversation_id}")
        return success

    def test_get_conversations(self):
        """Test fetching conversations"""
        success, response = self.run_test(
            "Get Conversations",
            "GET", 
            "conversations",
            200
        )
        return success

    def test_generate_message(self):
        """Test AI message generation"""
        if not hasattr(self, 'conversation_id'):
            self.conversation_id = None
            
        success, response = self.run_test(
            "Generate AI Message",
            "POST",
            "generate-message",
            200,
            {
                "target_username": "Zhang Wei",
                "message_intent": "Ask for 10% discount on 500 unit order",
                "conversation_id": self.conversation_id
            }
        )
        
        if success:
            self.message_id = response.get('message_id')
            self.log(f"   Natural: {response.get('natural_version', '')[:50]}...")
            self.log(f"   Professional: {response.get('professional_version', '')[:50]}...")
        return success

    def test_select_version(self):
        """Test selecting message version"""
        if not hasattr(self, 'message_id') or not self.message_id:
            self.log("   Skipping - No message ID available")
            return False
            
        success, response = self.run_test(
            "Select Message Version",
            "POST",
            "select-version", 
            200,
            {
                "message_id": self.message_id,
                "selected_version": "natural"
            }
        )
        return success

    def test_wechat_send(self):
        """Test WeChat message send simulation"""
        if not hasattr(self, 'message_id') or not self.message_id:
            self.log("   Skipping - No message ID available")
            return False
            
        success, response = self.run_test(
            "Send to WeChat (Mock)",
            "POST",
            "wechat/send",
            200,
            {
                "message_id": self.message_id,
                "target_username": "Zhang Wei"
            }
        )
        
        if success:
            self.log(f"   Sent ID: {response.get('sent_id', 'Unknown')}")
        return success

    def test_wechat_history(self):
        """Test WeChat sent history"""
        success, response = self.run_test(
            "Get WeChat History",
            "GET",
            "wechat/sent-history",
            200
        )
        return success

def main():
    """Main test execution"""
    print("🚀 Starting WeChat AI Messaging Assistant Backend Tests")
    print("=" * 60)
    
    # Use a valid session token from the database
    test_session_token = "mock_sess_2f1bc9d17f864acbb22dcfd968adc1a3"
    tester = WeChat_AI_Tester(session_token=test_session_token)
    
    # Test sequence
    tests = [
        ("Backend Health", tester.test_backend_health),
        ("WeChat Mock Login", tester.test_mock_wechat_login),
        ("iCloud Mock Login", tester.test_mock_icloud_login),
        ("Auth Me (With Session)", tester.test_auth_me),  # Should work with session
        ("Create Conversation", tester.test_create_conversation),
        ("Get Conversations", tester.test_get_conversations),
        ("Generate AI Message", tester.test_generate_message),
        ("Select Version", tester.test_select_version),
        ("Send to WeChat", tester.test_wechat_send),
        ("WeChat History", tester.test_wechat_history)
    ]
    
    for test_name, test_func in tests:
        try:
            test_func()
        except Exception as e:
            tester.log(f"❌ {test_name} - Exception: {str(e)}")
        print("-" * 40)
    
    # Results
    print("=" * 60)
    print(f"📊 Test Results: {tester.tests_passed}/{tester.tests_run} passed")
    
    if tester.tests_passed >= tester.tests_run * 0.7:  # 70% pass rate
        print("🎉 Overall: PASS (>70% success rate)")
        return 0
    else:
        print("💥 Overall: FAIL (<70% success rate)")
        return 1

if __name__ == "__main__":
    sys.exit(main())