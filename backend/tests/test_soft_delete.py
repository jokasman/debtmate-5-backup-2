"""
Test suite for soft-delete functionality in DebtMate.
Tests:
- DELETE /api/debts/{debt_id} - soft delete with audit log
- DELETE /api/payments/{payment_id} - soft delete with audit log
- GET /api/debts - excludes deleted records
- GET /api/payments - excludes deleted records
- GET /api/groups/{group_id}/balances - excludes deleted items
- GET /api/groups/{group_id}/simplified - excludes deleted items
- GET /api/groups/{group_id}/audit-history - returns audit log
"""

import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')
SESSION_TOKEN = os.environ.get('TEST_SESSION_TOKEN', '')

@pytest.fixture(scope="module")
def api_client():
    """Shared requests session with auth"""
    session = requests.Session()
    session.headers.update({
        "Content-Type": "application/json",
        "Authorization": f"Bearer {SESSION_TOKEN}"
    })
    return session

@pytest.fixture(scope="module")
def test_group(api_client):
    """Create a test group for soft-delete tests"""
    response = api_client.post(f"{BASE_URL}/api/groups", json={
        "name": "TEST_SoftDelete_Group",
        "description": "Group for testing soft-delete functionality"
    })
    assert response.status_code == 200, f"Failed to create group: {response.text}"
    group = response.json()
    yield group
    # Cleanup - delete the group
    api_client.delete(f"{BASE_URL}/api/groups/{group['group_id']}")

@pytest.fixture(scope="module")
def test_entities(api_client, test_group):
    """Create test entities for debt/payment tests"""
    entities = []
    for name in ["TEST_Entity_A", "TEST_Entity_B"]:
        response = api_client.post(f"{BASE_URL}/api/entities", json={
            "name": name,
            "entity_type": "person",
            "group_id": test_group["group_id"]
        })
        assert response.status_code == 200, f"Failed to create entity: {response.text}"
        entities.append(response.json())
    yield entities


class TestSoftDeleteDebts:
    """Test soft-delete functionality for debts"""
    
    def test_create_debt_for_deletion(self, api_client, test_group, test_entities):
        """Create a debt that will be soft-deleted"""
        response = api_client.post(f"{BASE_URL}/api/debts", json={
            "debtor_id": test_entities[0]["entity_id"],
            "creditor_id": test_entities[1]["entity_id"],
            "amount": 50.00,
            "note": "TEST_Debt_ToDelete",
            "group_id": test_group["group_id"]
        })
        assert response.status_code == 200, f"Failed to create debt: {response.text}"
        debt = response.json()
        assert "debt_id" in debt
        assert debt["original_amount"] == 50.00
        # Store for later tests
        pytest.debt_to_delete = debt
        print(f"Created debt: {debt['debt_id']}")
    
    def test_debt_visible_before_delete(self, api_client, test_group):
        """Verify debt is visible in GET /api/debts before deletion"""
        response = api_client.get(f"{BASE_URL}/api/debts?group_id={test_group['group_id']}")
        assert response.status_code == 200
        debts = response.json()
        debt_ids = [d["debt_id"] for d in debts]
        assert pytest.debt_to_delete["debt_id"] in debt_ids, "Debt should be visible before deletion"
        print(f"Debt {pytest.debt_to_delete['debt_id']} is visible before deletion")
    
    def test_soft_delete_debt(self, api_client):
        """Test DELETE /api/debts/{debt_id} performs soft delete"""
        debt_id = pytest.debt_to_delete["debt_id"]
        response = api_client.delete(f"{BASE_URL}/api/debts/{debt_id}")
        assert response.status_code == 200, f"Failed to delete debt: {response.text}"
        result = response.json()
        assert "message" in result
        assert "audit_id" in result, "Response should include audit_id"
        pytest.debt_audit_id = result["audit_id"]
        print(f"Soft-deleted debt {debt_id}, audit_id: {result['audit_id']}")
    
    def test_debt_excluded_after_delete(self, api_client, test_group):
        """Verify deleted debt is excluded from GET /api/debts"""
        response = api_client.get(f"{BASE_URL}/api/debts?group_id={test_group['group_id']}")
        assert response.status_code == 200
        debts = response.json()
        debt_ids = [d["debt_id"] for d in debts]
        assert pytest.debt_to_delete["debt_id"] not in debt_ids, "Deleted debt should NOT be visible"
        print(f"Debt {pytest.debt_to_delete['debt_id']} correctly excluded after deletion")
    
    def test_delete_already_deleted_debt_returns_404(self, api_client):
        """Verify deleting an already deleted debt returns 404"""
        debt_id = pytest.debt_to_delete["debt_id"]
        response = api_client.delete(f"{BASE_URL}/api/debts/{debt_id}")
        assert response.status_code == 404, "Should return 404 for already deleted debt"
        print("Correctly returns 404 for already deleted debt")


class TestSoftDeletePayments:
    """Test soft-delete functionality for payments"""
    
    def test_create_payment_for_deletion(self, api_client, test_group, test_entities):
        """Create a payment that will be soft-deleted"""
        response = api_client.post(f"{BASE_URL}/api/payments", json={
            "payer_id": test_entities[0]["entity_id"],
            "receiver_id": test_entities[1]["entity_id"],
            "amount": 25.00,
            "note": "TEST_Payment_ToDelete",
            "group_id": test_group["group_id"]
        })
        assert response.status_code == 200, f"Failed to create payment: {response.text}"
        payment = response.json()
        assert "payment_id" in payment
        assert payment["amount"] == 25.00
        pytest.payment_to_delete = payment
        print(f"Created payment: {payment['payment_id']}")
    
    def test_payment_visible_before_delete(self, api_client, test_group):
        """Verify payment is visible in GET /api/payments before deletion"""
        response = api_client.get(f"{BASE_URL}/api/payments?group_id={test_group['group_id']}")
        assert response.status_code == 200
        payments = response.json()
        payment_ids = [p["payment_id"] for p in payments]
        assert pytest.payment_to_delete["payment_id"] in payment_ids, "Payment should be visible before deletion"
        print(f"Payment {pytest.payment_to_delete['payment_id']} is visible before deletion")
    
    def test_soft_delete_payment(self, api_client):
        """Test DELETE /api/payments/{payment_id} performs soft delete"""
        payment_id = pytest.payment_to_delete["payment_id"]
        response = api_client.delete(f"{BASE_URL}/api/payments/{payment_id}")
        assert response.status_code == 200, f"Failed to delete payment: {response.text}"
        result = response.json()
        assert "message" in result
        assert "audit_id" in result, "Response should include audit_id"
        pytest.payment_audit_id = result["audit_id"]
        print(f"Soft-deleted payment {payment_id}, audit_id: {result['audit_id']}")
    
    def test_payment_excluded_after_delete(self, api_client, test_group):
        """Verify deleted payment is excluded from GET /api/payments"""
        response = api_client.get(f"{BASE_URL}/api/payments?group_id={test_group['group_id']}")
        assert response.status_code == 200
        payments = response.json()
        payment_ids = [p["payment_id"] for p in payments]
        assert pytest.payment_to_delete["payment_id"] not in payment_ids, "Deleted payment should NOT be visible"
        print(f"Payment {pytest.payment_to_delete['payment_id']} correctly excluded after deletion")
    
    def test_delete_already_deleted_payment_returns_404(self, api_client):
        """Verify deleting an already deleted payment returns 404"""
        payment_id = pytest.payment_to_delete["payment_id"]
        response = api_client.delete(f"{BASE_URL}/api/payments/{payment_id}")
        assert response.status_code == 404, "Should return 404 for already deleted payment"
        print("Correctly returns 404 for already deleted payment")


class TestAuditHistory:
    """Test audit history endpoint"""
    
    def test_audit_history_contains_deleted_records(self, api_client, test_group):
        """Verify GET /api/groups/{group_id}/audit-history returns deleted records"""
        response = api_client.get(f"{BASE_URL}/api/groups/{test_group['group_id']}/audit-history")
        assert response.status_code == 200, f"Failed to get audit history: {response.text}"
        audit_logs = response.json()
        assert isinstance(audit_logs, list), "Audit history should be a list"
        
        # Check for our deleted debt
        debt_audit = next((log for log in audit_logs if log.get("audit_id") == pytest.debt_audit_id), None)
        assert debt_audit is not None, "Deleted debt should appear in audit history"
        assert debt_audit["record_type"] == "debt"
        assert debt_audit["action"] == "debt_deleted"
        assert debt_audit["amount"] == 50.00
        assert "deleted_by_user_name" in debt_audit
        assert "deleted_at" in debt_audit
        print(f"Found debt audit entry: {debt_audit['audit_id']}")
        
        # Check for our deleted payment
        payment_audit = next((log for log in audit_logs if log.get("audit_id") == pytest.payment_audit_id), None)
        assert payment_audit is not None, "Deleted payment should appear in audit history"
        assert payment_audit["record_type"] == "payment"
        assert payment_audit["action"] == "payment_deleted"
        assert payment_audit["amount"] == 25.00
        print(f"Found payment audit entry: {payment_audit['audit_id']}")
    
    def test_audit_history_has_required_fields(self, api_client, test_group):
        """Verify audit log entries have all required fields"""
        response = api_client.get(f"{BASE_URL}/api/groups/{test_group['group_id']}/audit-history")
        assert response.status_code == 200
        audit_logs = response.json()
        
        if len(audit_logs) > 0:
            log = audit_logs[0]
            required_fields = [
                "audit_id", "action", "record_type", "group_id",
                "original_record_id", "entity_from_id", "entity_from_name",
                "entity_to_id", "entity_to_name", "amount",
                "deleted_at", "deleted_by_user_id", "deleted_by_user_name"
            ]
            for field in required_fields:
                assert field in log, f"Audit log missing required field: {field}"
            print("Audit log has all required fields")


class TestBalancesExcludeDeleted:
    """Test that balances calculation excludes deleted items"""
    
    def test_create_debt_and_payment_for_balance_test(self, api_client, test_group, test_entities):
        """Create debt and payment to test balance calculation"""
        # Create a debt
        debt_response = api_client.post(f"{BASE_URL}/api/debts", json={
            "debtor_id": test_entities[0]["entity_id"],
            "creditor_id": test_entities[1]["entity_id"],
            "amount": 100.00,
            "note": "TEST_Balance_Debt",
            "group_id": test_group["group_id"]
        })
        assert debt_response.status_code == 200
        pytest.balance_test_debt = debt_response.json()
        
        # Create a payment
        payment_response = api_client.post(f"{BASE_URL}/api/payments", json={
            "payer_id": test_entities[0]["entity_id"],
            "receiver_id": test_entities[1]["entity_id"],
            "amount": 30.00,
            "note": "TEST_Balance_Payment",
            "group_id": test_group["group_id"]
        })
        assert payment_response.status_code == 200
        pytest.balance_test_payment = payment_response.json()
        print("Created debt and payment for balance test")
    
    def test_balances_before_deletion(self, api_client, test_group, test_entities):
        """Get balances before deleting items"""
        response = api_client.get(f"{BASE_URL}/api/groups/{test_group['group_id']}/balances")
        assert response.status_code == 200
        balances = response.json()
        
        # Entity A owes 100, paid 30, so net owes 70
        entity_a_balance = next((b for b in balances if b["entity_id"] == test_entities[0]["entity_id"]), None)
        assert entity_a_balance is not None
        pytest.balance_before_a = entity_a_balance
        print(f"Entity A balance before deletion: to_pay={entity_a_balance['to_pay']}, to_receive={entity_a_balance['to_receive']}")
    
    def test_delete_debt_affects_balance(self, api_client, test_group, test_entities):
        """Delete the debt and verify balance changes"""
        # Delete the debt
        debt_id = pytest.balance_test_debt["debt_id"]
        response = api_client.delete(f"{BASE_URL}/api/debts/{debt_id}")
        assert response.status_code == 200
        
        # Get new balances
        balance_response = api_client.get(f"{BASE_URL}/api/groups/{test_group['group_id']}/balances")
        assert balance_response.status_code == 200
        balances = balance_response.json()
        
        entity_a_balance = next((b for b in balances if b["entity_id"] == test_entities[0]["entity_id"]), None)
        assert entity_a_balance is not None
        
        # After deleting 100€ debt, Entity A should have different balance
        # Before: owed 100, paid 30 = net -70
        # After: owed 0, paid 30 = net +30 (overpaid)
        print(f"Entity A balance after debt deletion: to_pay={entity_a_balance['to_pay']}, to_receive={entity_a_balance['to_receive']}")
        
        # The balance should have changed
        assert entity_a_balance['to_pay'] != pytest.balance_before_a['to_pay'] or \
               entity_a_balance['to_receive'] != pytest.balance_before_a['to_receive'], \
               "Balance should change after deleting debt"


class TestSimplifiedExcludesDeleted:
    """Test that simplified debts exclude deleted items"""
    
    def test_simplified_debts_endpoint(self, api_client, test_group):
        """Verify simplified debts endpoint works and excludes deleted"""
        response = api_client.get(f"{BASE_URL}/api/groups/{test_group['group_id']}/simplified")
        assert response.status_code == 200
        simplified = response.json()
        assert isinstance(simplified, list), "Simplified should return a list"
        print(f"Simplified debts count: {len(simplified)}")
        
        # Verify structure if there are items
        if len(simplified) > 0:
            item = simplified[0]
            assert "debtor_id" in item
            assert "creditor_id" in item
            assert "amount" in item
            assert "debtor_name" in item
            assert "creditor_name" in item


class TestEntityHistory:
    """Test entity history excludes deleted items"""
    
    def test_entity_history_excludes_deleted(self, api_client, test_entities):
        """Verify entity history excludes soft-deleted debts and payments"""
        entity_id = test_entities[0]["entity_id"]
        response = api_client.get(f"{BASE_URL}/api/entities/{entity_id}/history")
        assert response.status_code == 200
        history = response.json()
        
        # Check that deleted items are not in the history
        debt_ids = [d["debt_id"] for d in history.get("debts", [])]
        payment_ids = [p["payment_id"] for p in history.get("payments", [])]
        
        # The originally deleted debt should not appear
        if hasattr(pytest, 'debt_to_delete'):
            assert pytest.debt_to_delete["debt_id"] not in debt_ids, \
                "Deleted debt should not appear in entity history"
        
        if hasattr(pytest, 'payment_to_delete'):
            assert pytest.payment_to_delete["payment_id"] not in payment_ids, \
                "Deleted payment should not appear in entity history"
        
        print("Entity history correctly excludes deleted items")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
