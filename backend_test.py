#!/usr/bin/env python3
"""
DebtMate Backend API Testing Suite
Tests all API endpoints with authentication
"""

import requests
import sys
import json
import time
from datetime import datetime, timedelta
from pymongo import MongoClient
import uuid

class DebtMateAPITester:
    def __init__(self, base_url="https://debt-tracker-web.preview.emergentagent.com"):
        self.base_url = base_url
        self.session_token = None
        self.user_id = None
        self.test_group_id = None
        self.test_entity_ids = []
        self.test_debt_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []
        
        # MongoDB connection for test data setup
        self.mongo_client = MongoClient("mongodb://localhost:27017")
        self.db = self.mongo_client["test_database"]

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} - {name}")
        if details:
            print(f"    {details}")
        
        if success:
            self.tests_passed += 1
        else:
            self.failed_tests.append({"name": name, "details": details})

    def setup_test_user(self):
        """Create test user and session in MongoDB"""
        print("\n🔧 Setting up test user and session...")
        
        # Generate test data
        timestamp = int(time.time())
        self.user_id = f"test-user-{timestamp}"
        self.session_token = f"test_session_{timestamp}"
        
        # Create test user
        user_doc = {
            "user_id": self.user_id,
            "email": f"test.user.{timestamp}@example.com",
            "name": "Test User",
            "picture": "https://via.placeholder.com/150",
            "created_at": datetime.utcnow().isoformat()
        }
        
        # Create test session
        session_doc = {
            "user_id": self.user_id,
            "session_token": self.session_token,
            "expires_at": (datetime.utcnow() + timedelta(days=7)).isoformat(),
            "created_at": datetime.utcnow().isoformat()
        }
        
        try:
            self.db.users.insert_one(user_doc)
            self.db.user_sessions.insert_one(session_doc)
            print(f"✅ Created test user: {self.user_id}")
            print(f"✅ Created session token: {self.session_token}")
            return True
        except Exception as e:
            print(f"❌ Failed to create test user: {e}")
            return False

    def cleanup_test_data(self):
        """Clean up test data from MongoDB"""
        print("\n🧹 Cleaning up test data...")
        try:
            # Delete test user and session
            self.db.users.delete_many({"email": {"$regex": "test\\.user\\.*"}})
            self.db.user_sessions.delete_many({"session_token": {"$regex": "test_session.*"}})
            
            # Delete test groups, entities, debts, payments
            if self.test_group_id:
                self.db.groups.delete_many({"group_id": self.test_group_id})
                self.db.entities.delete_many({"group_id": self.test_group_id})
                self.db.debts.delete_many({"group_id": self.test_group_id})
                self.db.payments.delete_many({"group_id": self.test_group_id})
            
            print("✅ Test data cleaned up")
        except Exception as e:
            print(f"⚠️ Cleanup warning: {e}")

    def make_request(self, method, endpoint, data=None, expected_status=200):
        """Make authenticated API request"""
        url = f"{self.base_url}/api/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if self.session_token:
            headers['Authorization'] = f'Bearer {self.session_token}'
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)
            else:
                return False, f"Unsupported method: {method}"
            
            success = response.status_code == expected_status
            result_data = {}
            
            try:
                result_data = response.json()
            except:
                result_data = {"text": response.text}
            
            return success, result_data, response.status_code
            
        except Exception as e:
            return False, {"error": str(e)}, 0

    def test_health_endpoints(self):
        """Test basic health endpoints"""
        print("\n📊 Testing Health Endpoints...")
        
        # Test root endpoint
        success, data, status = self.make_request('GET', '', expected_status=200)
        self.log_test("GET /api/", success, f"Status: {status}, Response: {data}")
        
        # Test health endpoint
        success, data, status = self.make_request('GET', 'health', expected_status=200)
        self.log_test("GET /api/health", success, f"Status: {status}, Response: {data}")

    def test_auth_endpoints(self):
        """Test authentication endpoints"""
        print("\n🔐 Testing Authentication...")
        
        # Test /api/auth/me without token (should fail)
        old_token = self.session_token
        self.session_token = None
        success, data, status = self.make_request('GET', 'auth/me', expected_status=401)
        self.log_test("GET /api/auth/me (unauthenticated)", success, f"Status: {status}")
        
        # Restore token and test with valid session
        self.session_token = old_token
        success, data, status = self.make_request('GET', 'auth/me', expected_status=200)
        self.log_test("GET /api/auth/me (authenticated)", success, f"Status: {status}, User: {data.get('name', 'N/A')}")

    def test_groups_crud(self):
        """Test groups CRUD operations"""
        print("\n👥 Testing Groups CRUD...")
        
        # Create group
        group_data = {
            "name": "Test Group",
            "description": "Test group for API testing"
        }
        success, data, status = self.make_request('POST', 'groups', group_data, expected_status=200)
        if success and 'group_id' in data:
            self.test_group_id = data['group_id']
        self.log_test("POST /api/groups", success, f"Status: {status}, Group ID: {data.get('group_id', 'N/A')}")
        
        # Get groups
        success, data, status = self.make_request('GET', 'groups', expected_status=200)
        self.log_test("GET /api/groups", success, f"Status: {status}, Count: {len(data) if isinstance(data, list) else 0}")
        
        # Get specific group
        if self.test_group_id:
            success, data, status = self.make_request('GET', f'groups/{self.test_group_id}', expected_status=200)
            self.log_test(f"GET /api/groups/{self.test_group_id}", success, f"Status: {status}, Name: {data.get('name', 'N/A')}")

    def test_entities_crud(self):
        """Test entities CRUD operations"""
        print("\n🏷️ Testing Entities CRUD...")
        
        if not self.test_group_id:
            self.log_test("Entities CRUD", False, "No test group available")
            return
        
        # Create entities
        entities = [
            {"name": "João Silva", "entity_type": "person", "group_id": self.test_group_id},
            {"name": "Maria Santos", "entity_type": "person", "group_id": self.test_group_id},
            {"name": "Restaurante XYZ", "entity_type": "company", "group_id": self.test_group_id}
        ]
        
        for entity_data in entities:
            success, data, status = self.make_request('POST', 'entities', entity_data, expected_status=200)
            if success and 'entity_id' in data:
                self.test_entity_ids.append(data['entity_id'])
            self.log_test(f"POST /api/entities ({entity_data['name']})", success, f"Status: {status}, ID: {data.get('entity_id', 'N/A')}")
        
        # Get entities
        success, data, status = self.make_request('GET', f'entities?group_id={self.test_group_id}', expected_status=200)
        self.log_test("GET /api/entities", success, f"Status: {status}, Count: {len(data) if isinstance(data, list) else 0}")

    def test_debts_crud(self):
        """Test debts CRUD operations"""
        print("\n💰 Testing Debts CRUD...")
        
        if len(self.test_entity_ids) < 2:
            self.log_test("Debts CRUD", False, "Need at least 2 entities")
            return
        
        # Create debt
        debt_data = {
            "debtor_id": self.test_entity_ids[0],
            "creditor_id": self.test_entity_ids[1],
            "amount": 25.50,
            "note": "Test debt",
            "group_id": self.test_group_id
        }
        success, data, status = self.make_request('POST', 'debts', debt_data, expected_status=200)
        if success and 'debt_id' in data:
            self.test_debt_id = data['debt_id']
        self.log_test("POST /api/debts", success, f"Status: {status}, Debt ID: {data.get('debt_id', 'N/A')}")
        
        # Get debts
        success, data, status = self.make_request('GET', f'debts?group_id={self.test_group_id}', expected_status=200)
        self.log_test("GET /api/debts", success, f"Status: {status}, Count: {len(data) if isinstance(data, list) else 0}")

    def test_payments_crud(self):
        """Test payments CRUD operations"""
        print("\n💳 Testing Payments CRUD...")
        
        if len(self.test_entity_ids) < 2:
            self.log_test("Payments CRUD", False, "Need at least 2 entities")
            return
        
        # Create payment
        payment_data = {
            "payer_id": self.test_entity_ids[0],
            "receiver_id": self.test_entity_ids[1],
            "amount": 10.00,
            "note": "Test payment",
            "group_id": self.test_group_id
        }
        success, data, status = self.make_request('POST', 'payments', payment_data, expected_status=200)
        self.log_test("POST /api/payments", success, f"Status: {status}, Payment ID: {data.get('payment_id', 'N/A')}")
        
        # Get payments
        success, data, status = self.make_request('GET', f'payments?group_id={self.test_group_id}', expected_status=200)
        self.log_test("GET /api/payments", success, f"Status: {status}, Count: {len(data) if isinstance(data, list) else 0}")

    def test_debt_settlement(self):
        """Test debt settlement"""
        print("\n⚖️ Testing Debt Settlement...")
        
        if not self.test_debt_id:
            self.log_test("Debt Settlement", False, "No test debt available")
            return
        
        # Settle debt
        settle_data = {"debt_id": self.test_debt_id}
        success, data, status = self.make_request('POST', 'debts/settle', settle_data, expected_status=200)
        self.log_test("POST /api/debts/settle", success, f"Status: {status}, Settled: {success}")

    def test_group_analytics(self):
        """Test group analytics endpoints"""
        print("\n📈 Testing Group Analytics...")
        
        if not self.test_group_id:
            self.log_test("Group Analytics", False, "No test group available")
            return
        
        # Test balances
        success, data, status = self.make_request('GET', f'groups/{self.test_group_id}/balances', expected_status=200)
        self.log_test("GET /api/groups/{id}/balances", success, f"Status: {status}, Balances: {len(data) if isinstance(data, list) else 0}")
        
        # Test simplified debts
        success, data, status = self.make_request('GET', f'groups/{self.test_group_id}/simplified', expected_status=200)
        self.log_test("GET /api/groups/{id}/simplified", success, f"Status: {status}, Simplified: {len(data) if isinstance(data, list) else 0}")
        
        # Test summary
        success, data, status = self.make_request('GET', f'groups/{self.test_group_id}/summary', expected_status=200)
        self.log_test("GET /api/groups/{id}/summary", success, f"Status: {status}, Summaries: {len(data.get('summaries', [])) if isinstance(data, dict) else 0}")

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting DebtMate API Tests...")
        print(f"🌐 Backend URL: {self.base_url}")
        
        # Setup
        if not self.setup_test_user():
            print("❌ Failed to setup test user. Aborting tests.")
            return False
        
        try:
            # Run tests in order
            self.test_health_endpoints()
            self.test_auth_endpoints()
            self.test_groups_crud()
            self.test_entities_crud()
            self.test_debts_crud()
            self.test_payments_crud()
            self.test_debt_settlement()
            self.test_group_analytics()
            
        finally:
            # Cleanup
            self.cleanup_test_data()
        
        # Print summary
        print(f"\n📊 Test Summary:")
        print(f"   Tests Run: {self.tests_run}")
        print(f"   Tests Passed: {self.tests_passed}")
        print(f"   Tests Failed: {len(self.failed_tests)}")
        print(f"   Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%")
        
        if self.failed_tests:
            print(f"\n❌ Failed Tests:")
            for test in self.failed_tests:
                print(f"   - {test['name']}: {test['details']}")
        
        return len(self.failed_tests) == 0

def main():
    """Main test runner"""
    tester = DebtMateAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())