from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import secrets
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict
import uuid
from datetime import datetime, timezone, timedelta
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Google OAuth Configuration
GOOGLE_CLIENT_ID = os.environ.get('GOOGLE_CLIENT_ID', '')
GOOGLE_CLIENT_SECRET = os.environ.get('GOOGLE_CLIENT_SECRET', '')
GOOGLE_REDIRECT_URI = os.environ.get('GOOGLE_REDIRECT_URI', '')

# Frontend URL for CORS
FRONTEND_URL = os.environ.get('FRONTEND_URL', 'https://debtmate-5.vercel.app')

# Create the main app
app = FastAPI()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==================== CORS CONFIGURATION (MUST BE FIRST) ====================
# Get allowed origins from environment or use defaults
cors_origins_env = os.environ.get('CORS_ORIGINS', '')
if cors_origins_env:
    cors_origins = [origin.strip() for origin in cors_origins_env.split(',') if origin.strip()]
else:
    cors_origins = []

# Always include the frontend URL
if FRONTEND_URL and FRONTEND_URL not in cors_origins:
    cors_origins.append(FRONTEND_URL)

# Add localhost for development
dev_origins = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
]
for origin in dev_origins:
    if origin not in cors_origins:
        cors_origins.append(origin)

logger.info(f"CORS allowed origins: {cors_origins}")

# Add CORS middleware BEFORE routes
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["*"],
    expose_headers=["*"],
    max_age=86400,  # Cache preflight for 24 hours
)

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# WebSocket connection manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, group_id: str):
        await websocket.accept()
        if group_id not in self.active_connections:
            self.active_connections[group_id] = []
        self.active_connections[group_id].append(websocket)

    def disconnect(self, websocket: WebSocket, group_id: str):
        if group_id in self.active_connections:
            if websocket in self.active_connections[group_id]:
                self.active_connections[group_id].remove(websocket)

    async def broadcast(self, group_id: str, message: dict):
        if group_id in self.active_connections:
            for connection in self.active_connections[group_id]:
                try:
                    await connection.send_json(message)
                except:
                    pass

manager = ConnectionManager()

# ==================== MODELS ====================

class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserSession(BaseModel):
    session_id: str = Field(default_factory=lambda: f"sess_{uuid.uuid4().hex}")
    user_id: str
    session_token: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Group(BaseModel):
    group_id: str = Field(default_factory=lambda: f"grp_{uuid.uuid4().hex[:12]}")
    name: str
    description: Optional[str] = None
    owner_id: str
    members: List[str] = []
    invite_code: str = Field(default_factory=lambda: uuid.uuid4().hex[:8])
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class GroupCreate(BaseModel):
    name: str
    description: Optional[str] = None

class Entity(BaseModel):
    entity_id: str = Field(default_factory=lambda: f"ent_{uuid.uuid4().hex[:12]}")
    name: str
    entity_type: Optional[str] = "person"
    note: Optional[str] = None
    group_id: Optional[str] = None
    owner_id: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class EntityCreate(BaseModel):
    name: str
    entity_type: Optional[str] = "person"
    note: Optional[str] = None
    group_id: Optional[str] = None

class EntityUpdate(BaseModel):
    name: Optional[str] = None
    entity_type: Optional[str] = None
    note: Optional[str] = None

class Debt(BaseModel):
    debt_id: str = Field(default_factory=lambda: f"debt_{uuid.uuid4().hex[:12]}")
    debtor_id: str
    creditor_id: str
    amount: float
    original_amount: float
    paid_amount: float = 0.0
    status: str = "pending"
    note: Optional[str] = None
    group_id: str
    created_by: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DebtCreate(BaseModel):
    debtor_id: str
    creditor_id: str
    amount: float
    note: Optional[str] = None
    group_id: str
    date: Optional[str] = None

class DebtUpdate(BaseModel):
    debtor_id: Optional[str] = None
    creditor_id: Optional[str] = None
    amount: Optional[float] = None
    note: Optional[str] = None

class Payment(BaseModel):
    payment_id: str = Field(default_factory=lambda: f"pay_{uuid.uuid4().hex[:12]}")
    payer_id: str
    receiver_id: str
    amount: float
    note: Optional[str] = None
    group_id: str
    debt_id: Optional[str] = None
    created_by: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PaymentCreate(BaseModel):
    payer_id: str
    receiver_id: str
    amount: float
    note: Optional[str] = None
    group_id: str
    date: Optional[str] = None

class PaymentUpdate(BaseModel):
    payer_id: Optional[str] = None
    receiver_id: Optional[str] = None
    amount: Optional[float] = None
    note: Optional[str] = None

class GoogleAuthExchange(BaseModel):
    code: str
    state: Optional[str] = None

class AuditLog(BaseModel):
    """
    Immutable audit log entry for tracking deletions.
    This collection cannot be edited or deleted.
    """
    audit_id: str = Field(default_factory=lambda: f"audit_{uuid.uuid4().hex[:12]}")
    action: str  # "debt_deleted" or "payment_deleted"
    record_type: str  # "debt" or "payment"
    group_id: str
    original_record_id: str
    original_data: dict  # Full snapshot of deleted record
    entity_from_id: str  # debtor or payer
    entity_from_name: str
    entity_to_id: str  # creditor or receiver
    entity_to_name: str
    amount: float
    note: Optional[str] = None
    original_created_at: str  # When the original record was created
    deleted_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    deleted_by_user_id: str
    deleted_by_user_name: str

# ==================== COOKIE HELPER ====================

def set_auth_cookie(response: Response, session_token: str):
    """
    Set authentication cookie with proper cross-origin settings.
    For cross-origin (Vercel <-> Railway), we need:
    - SameSite=None (allows cross-site cookies)
    - Secure=True (required when SameSite=None)
    - HttpOnly=True (prevents JS access)
    """
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,  # Required for SameSite=None
        samesite="none",  # Required for cross-origin
        path="/",
        max_age=7 * 24 * 60 * 60,  # 7 days
        # Don't set domain - let browser use the backend domain
    )

def delete_auth_cookie(response: Response):
    """Delete authentication cookie"""
    response.delete_cookie(
        key="session_token",
        path="/",
        secure=True,
        samesite="none",
    )

# ==================== AUTH HELPERS ====================

def generate_session_token() -> str:
    """Generate a secure random session token"""
    return secrets.token_urlsafe(32)

async def get_current_user(request: Request) -> User:
    """Get current user from session token in cookie or Authorization header"""
    session_token = request.cookies.get("session_token")
    
    # Also check Authorization header as fallback
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header.split(" ")[1]
    
    if not session_token:
        logger.warning("No session token found in request")
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    session_doc = await db.user_sessions.find_one(
        {"session_token": session_token},
        {"_id": 0}
    )
    
    if not session_doc:
        logger.warning(f"Session not found for token: {session_token[:10]}...")
        raise HTTPException(status_code=401, detail="Invalid session")
    
    expires_at = session_doc["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        logger.warning("Session expired")
        raise HTTPException(status_code=401, detail="Session expired")
    
    user_doc = await db.users.find_one(
        {"user_id": session_doc["user_id"]},
        {"_id": 0}
    )
    
    if not user_doc:
        logger.warning(f"User not found: {session_doc['user_id']}")
        raise HTTPException(status_code=401, detail="User not found")
    
    return User(**user_doc)

# ==================== GOOGLE OAUTH ENDPOINTS ====================

@api_router.get("/auth/google/url")
async def get_google_auth_url(redirect_uri: Optional[str] = None):
    """
    Generate Google OAuth authorization URL.
    Frontend should redirect user to this URL.
    """
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=500, detail="Google OAuth not configured. Set GOOGLE_CLIENT_ID environment variable.")
    
    # Use provided redirect_uri or fall back to configured one
    callback_uri = redirect_uri or GOOGLE_REDIRECT_URI
    
    if not callback_uri:
        raise HTTPException(status_code=500, detail="No redirect URI configured")
    
    # Generate state parameter for CSRF protection
    state = secrets.token_urlsafe(32)
    
    # Store state in database for validation (expires in 10 minutes)
    await db.oauth_states.insert_one({
        "state": state,
        "redirect_uri": callback_uri,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "expires_at": (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()
    })
    
    # Build Google OAuth URL
    params = {
        "client_id": GOOGLE_CLIENT_ID,
        "redirect_uri": callback_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "offline",
        "state": state,
        "prompt": "select_account"
    }
    
    # URL encode the parameters properly
    from urllib.parse import urlencode
    query_string = urlencode(params)
    auth_url = f"https://accounts.google.com/o/oauth2/v2/auth?{query_string}"
    
    logger.info(f"Generated OAuth URL with redirect_uri: {callback_uri}")
    
    return {
        "auth_url": auth_url,
        "state": state
    }

@api_router.post("/auth/google/exchange")
async def exchange_google_code(auth_data: GoogleAuthExchange, response: Response):
    """
    Exchange Google authorization code for tokens and create user session.
    """
    if not GOOGLE_CLIENT_ID or not GOOGLE_CLIENT_SECRET:
        raise HTTPException(status_code=500, detail="Google OAuth not configured")
    
    logger.info(f"Exchanging code, state provided: {bool(auth_data.state)}")
    
    # Validate state parameter if provided
    redirect_uri = GOOGLE_REDIRECT_URI
    if auth_data.state:
        state_doc = await db.oauth_states.find_one({"state": auth_data.state})
        if state_doc:
            # Check expiration
            expires_at = datetime.fromisoformat(state_doc["expires_at"])
            if expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            if expires_at < datetime.now(timezone.utc):
                logger.warning("State parameter expired")
                # Don't fail, just use default redirect_uri
            else:
                redirect_uri = state_doc.get("redirect_uri", GOOGLE_REDIRECT_URI)
            
            # Delete used state
            await db.oauth_states.delete_one({"state": auth_data.state})
        else:
            logger.warning("State not found in database, continuing anyway")
    
    if not redirect_uri:
        raise HTTPException(status_code=500, detail="No redirect URI available")
    
    logger.info(f"Using redirect_uri for token exchange: {redirect_uri}")
    
    # Exchange authorization code for tokens
    async with httpx.AsyncClient() as http_client:
        try:
            token_response = await http_client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "client_id": GOOGLE_CLIENT_ID,
                    "client_secret": GOOGLE_CLIENT_SECRET,
                    "code": auth_data.code,
                    "grant_type": "authorization_code",
                    "redirect_uri": redirect_uri,
                },
                headers={"Content-Type": "application/x-www-form-urlencoded"},
                timeout=30.0
            )
        except Exception as e:
            logger.error(f"Token exchange request failed: {e}")
            raise HTTPException(status_code=500, detail=f"Token exchange failed: {str(e)}")
        
        if token_response.status_code != 200:
            error_detail = token_response.json().get('error_description', token_response.text)
            logger.error(f"Token exchange failed: {error_detail}")
            raise HTTPException(
                status_code=401, 
                detail=f"Failed to exchange code: {error_detail}"
            )
        
        token_data = token_response.json()
        access_token = token_data.get("access_token")
        
        if not access_token:
            raise HTTPException(status_code=401, detail="No access token received")
        
        logger.info("Successfully obtained access token")
        
        # Fetch user profile from Google
        try:
            userinfo_response = await http_client.get(
                "https://www.googleapis.com/oauth2/v2/userinfo",
                headers={"Authorization": f"Bearer {access_token}"},
                timeout=30.0
            )
        except Exception as e:
            logger.error(f"User info request failed: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to fetch user info: {str(e)}")
        
        if userinfo_response.status_code != 200:
            logger.error(f"Failed to fetch user info: {userinfo_response.text}")
            raise HTTPException(status_code=401, detail="Failed to fetch user profile")
        
        google_user = userinfo_response.json()
    
    email = google_user.get("email")
    name = google_user.get("name", email.split("@")[0] if email else "User")
    picture = google_user.get("picture")
    
    if not email:
        raise HTTPException(status_code=400, detail="Email not provided by Google")
    
    logger.info(f"Google user: {email}")
    
    # Check if user exists
    existing_user = await db.users.find_one({"email": email}, {"_id": 0})
    
    if existing_user:
        user_id = existing_user["user_id"]
        # Update user data
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {
                "name": name,
                "picture": picture,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        logger.info(f"Updated existing user: {user_id}")
    else:
        # Create new user
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user_doc = {
            "user_id": user_id,
            "email": email,
            "name": name,
            "picture": picture,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(user_doc)
        logger.info(f"Created new user: {user_id}")
    
    # Create session
    session_token = generate_session_token()
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    
    session_doc = {
        "session_id": f"sess_{uuid.uuid4().hex}",
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at.isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.user_sessions.insert_one(session_doc)
    logger.info(f"Created session for user: {user_id}")
    
    # Set secure HTTP-only cookie
    set_auth_cookie(response, session_token)
    
    # Return user data AND session token (for clients that can't use cookies)
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    
    return {
        **user_doc,
        "session_token": session_token  # Include for localStorage fallback
    }

@api_router.get("/auth/me")
async def get_me(request: Request):
    """Get current authenticated user"""
    user = await get_current_user(request)
    return user.model_dump()

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout user - delete session and clear cookie"""
    session_token = request.cookies.get("session_token")
    
    # Also check Authorization header
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header.split(" ")[1]
    
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
        logger.info("Session deleted")
    
    delete_auth_cookie(response)
    
    return {"message": "Logged out successfully"}

# ==================== GROUPS ENDPOINTS ====================

@api_router.get("/groups", response_model=List[dict])
async def get_groups(request: Request):
    """Get all groups for current user"""
    user = await get_current_user(request)
    groups = await db.groups.find(
        {"$or": [{"owner_id": user.user_id}, {"members": user.user_id}]},
        {"_id": 0}
    ).to_list(100)
    return groups

@api_router.post("/groups")
async def create_group(group_data: GroupCreate, request: Request):
    """Create a new group"""
    user = await get_current_user(request)
    
    group = Group(
        name=group_data.name,
        description=group_data.description,
        owner_id=user.user_id,
        members=[user.user_id]
    )
    
    group_dict = group.model_dump()
    group_dict["created_at"] = group_dict["created_at"].isoformat()
    
    await db.groups.insert_one(group_dict)
    
    result = await db.groups.find_one({"group_id": group.group_id}, {"_id": 0})
    return result

@api_router.get("/groups/{group_id}")
async def get_group(group_id: str, request: Request):
    """Get group details"""
    user = await get_current_user(request)
    
    group = await db.groups.find_one({"group_id": group_id}, {"_id": 0})
    
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    if user.user_id not in group.get("members", []) and group.get("owner_id") != user.user_id:
        raise HTTPException(status_code=403, detail="Not a member of this group")
    
    return group

@api_router.post("/groups/join/{invite_code}")
async def join_group(invite_code: str, request: Request):
    """Join a group using invite code"""
    user = await get_current_user(request)
    
    group = await db.groups.find_one({"invite_code": invite_code}, {"_id": 0})
    
    if not group:
        raise HTTPException(status_code=404, detail="Invalid invite code")
    
    if user.user_id in group.get("members", []):
        return group
    
    await db.groups.update_one(
        {"group_id": group["group_id"]},
        {"$addToSet": {"members": user.user_id}}
    )
    
    updated_group = await db.groups.find_one({"group_id": group["group_id"]}, {"_id": 0})
    
    await manager.broadcast(group["group_id"], {
        "type": "member_joined",
        "user_id": user.user_id,
        "user_name": user.name
    })
    
    return updated_group

@api_router.post("/groups/{group_id}/leave")
async def leave_group(group_id: str, request: Request):
    """Leave a group"""
    user = await get_current_user(request)
    
    group = await db.groups.find_one({"group_id": group_id}, {"_id": 0})
    
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    if group.get("owner_id") == user.user_id:
        raise HTTPException(status_code=400, detail="Owner cannot leave. Transfer ownership or delete the group.")
    
    await db.groups.update_one(
        {"group_id": group_id},
        {"$pull": {"members": user.user_id}}
    )
    
    return {"message": "Left group successfully"}

@api_router.delete("/groups/{group_id}")
async def delete_group(group_id: str, request: Request):
    """Delete a group (owner only)"""
    user = await get_current_user(request)
    
    group = await db.groups.find_one({"group_id": group_id}, {"_id": 0})
    
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    if group.get("owner_id") != user.user_id:
        raise HTTPException(status_code=403, detail="Only owner can delete the group")
    
    await db.groups.delete_one({"group_id": group_id})
    await db.entities.delete_many({"group_id": group_id})
    await db.debts.delete_many({"group_id": group_id})
    await db.payments.delete_many({"group_id": group_id})
    
    return {"message": "Group deleted"}

@api_router.get("/groups/{group_id}/members")
async def get_group_members(group_id: str, request: Request):
    """Get group members with user details"""
    user = await get_current_user(request)
    
    group = await db.groups.find_one({"group_id": group_id}, {"_id": 0})
    
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    if user.user_id not in group.get("members", []):
        raise HTTPException(status_code=403, detail="Not a member")
    
    member_ids = group.get("members", [])
    members = await db.users.find(
        {"user_id": {"$in": member_ids}},
        {"_id": 0, "user_id": 1, "name": 1, "email": 1, "picture": 1}
    ).to_list(100)
    
    return members

# ==================== ENTITIES ENDPOINTS ====================

@api_router.get("/entities")
async def get_entities(request: Request, group_id: Optional[str] = None):
    """Get entities for current user or group"""
    user = await get_current_user(request)
    
    query = {}
    if group_id:
        query["group_id"] = group_id
    else:
        query["$or"] = [{"owner_id": user.user_id}, {"group_id": {"$exists": True}}]
    
    entities = await db.entities.find(query, {"_id": 0}).to_list(500)
    return entities

@api_router.post("/entities")
async def create_entity(entity_data: EntityCreate, request: Request):
    """Create a new entity"""
    user = await get_current_user(request)
    
    entity = Entity(
        name=entity_data.name,
        entity_type=entity_data.entity_type,
        note=entity_data.note,
        group_id=entity_data.group_id,
        owner_id=user.user_id
    )
    
    entity_dict = entity.model_dump()
    entity_dict["created_at"] = entity_dict["created_at"].isoformat()
    
    await db.entities.insert_one(entity_dict)
    
    result = await db.entities.find_one({"entity_id": entity.entity_id}, {"_id": 0})
    
    if entity_data.group_id:
        await manager.broadcast(entity_data.group_id, {
            "type": "entity_created",
            "entity": result
        })
    
    return result

@api_router.get("/entities/{entity_id}")
async def get_entity(entity_id: str, request: Request):
    """Get entity details"""
    await get_current_user(request)
    
    entity = await db.entities.find_one({"entity_id": entity_id}, {"_id": 0})
    
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")
    
    return entity

@api_router.put("/entities/{entity_id}")
async def update_entity(entity_id: str, entity_data: EntityUpdate, request: Request):
    """Update an entity"""
    await get_current_user(request)
    
    entity = await db.entities.find_one({"entity_id": entity_id}, {"_id": 0})
    
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")
    
    update_data = {k: v for k, v in entity_data.model_dump().items() if v is not None}
    
    if update_data:
        await db.entities.update_one(
            {"entity_id": entity_id},
            {"$set": update_data}
        )
    
    result = await db.entities.find_one({"entity_id": entity_id}, {"_id": 0})
    return result

@api_router.delete("/entities/{entity_id}")
async def delete_entity(entity_id: str, request: Request):
    """Delete an entity"""
    await get_current_user(request)
    
    entity = await db.entities.find_one({"entity_id": entity_id}, {"_id": 0})
    
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")
    
    await db.entities.delete_one({"entity_id": entity_id})
    
    return {"message": "Entity deleted"}

# ==================== DEBTS ENDPOINTS ====================

@api_router.get("/debts")
async def get_debts(request: Request, group_id: Optional[str] = None, status: Optional[str] = None):
    """Get debts (excludes soft-deleted)"""
    await get_current_user(request)
    
    query = {"deleted": {"$ne": True}}
    if group_id:
        query["group_id"] = group_id
    if status:
        query["status"] = status
    
    debts = await db.debts.find(query, {"_id": 0}).to_list(500)
    return debts

@api_router.post("/debts")
async def create_debt(debt_data: DebtCreate, request: Request):
    """Create a new debt"""
    user = await get_current_user(request)
    
    debt = Debt(
        debtor_id=debt_data.debtor_id,
        creditor_id=debt_data.creditor_id,
        amount=debt_data.amount,
        original_amount=debt_data.amount,
        note=debt_data.note,
        group_id=debt_data.group_id,
        created_by=user.user_id
    )
    
    debt_dict = debt.model_dump()
    debt_dict["created_at"] = debt_dict["created_at"].isoformat()
    debt_dict["updated_at"] = debt_dict["updated_at"].isoformat()
    
    await db.debts.insert_one(debt_dict)
    
    result = await db.debts.find_one({"debt_id": debt.debt_id}, {"_id": 0})
    
    await manager.broadcast(debt_data.group_id, {
        "type": "debt_created",
        "debt": result
    })
    
    return result

@api_router.delete("/debts/{debt_id}")
async def delete_debt(debt_id: str, request: Request):
    """
    Delete a debt (soft delete with audit trail).
    The debt is marked as deleted and an audit entry is created.
    """
    user = await get_current_user(request)
    
    debt = await db.debts.find_one({"debt_id": debt_id, "deleted": {"$ne": True}}, {"_id": 0})
    
    if not debt:
        raise HTTPException(status_code=404, detail="Debt not found")
    
    # Get entity names for audit log
    debtor = await db.entities.find_one({"entity_id": debt["debtor_id"]}, {"_id": 0})
    creditor = await db.entities.find_one({"entity_id": debt["creditor_id"]}, {"_id": 0})
    
    debtor_name = debtor["name"] if debtor else "Unknown"
    creditor_name = creditor["name"] if creditor else "Unknown"
    
    # Create audit log entry
    audit_entry = {
        "audit_id": f"audit_{uuid.uuid4().hex[:12]}",
        "action": "debt_deleted",
        "record_type": "debt",
        "group_id": debt["group_id"],
        "original_record_id": debt_id,
        "original_data": debt,
        "entity_from_id": debt["debtor_id"],
        "entity_from_name": debtor_name,
        "entity_to_id": debt["creditor_id"],
        "entity_to_name": creditor_name,
        "amount": debt["original_amount"],
        "note": debt.get("note"),
        "original_created_at": debt["created_at"],
        "deleted_at": datetime.now(timezone.utc).isoformat(),
        "deleted_by_user_id": user.user_id,
        "deleted_by_user_name": user.name
    }
    
    # Insert audit entry (immutable)
    await db.audit_log.insert_one(audit_entry)
    
    # Soft delete the debt
    await db.debts.update_one(
        {"debt_id": debt_id},
        {"$set": {
            "deleted": True,
            "deleted_at": datetime.now(timezone.utc).isoformat(),
            "deleted_by": user.user_id
        }}
    )
    
    # Broadcast update
    await manager.broadcast(debt["group_id"], {
        "type": "debt_deleted",
        "debt_id": debt_id
    })
    
    return {"message": "Debt deleted", "audit_id": audit_entry["audit_id"]}

@api_router.put("/debts/{debt_id}")
async def update_debt(debt_id: str, debt_data: DebtUpdate, request: Request):
    """Update a debt"""
    await get_current_user(request)
    
    debt = await db.debts.find_one({"debt_id": debt_id}, {"_id": 0})
    
    if not debt:
        raise HTTPException(status_code=404, detail="Debt not found")
    
    update_data = {k: v for k, v in debt_data.model_dump().items() if v is not None}
    
    if "amount" in update_data:
        update_data["original_amount"] = update_data["amount"]
    
    if update_data:
        update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
        await db.debts.update_one(
            {"debt_id": debt_id},
            {"$set": update_data}
        )
    
    result = await db.debts.find_one({"debt_id": debt_id}, {"_id": 0})
    return result

# ==================== PAYMENTS ENDPOINTS ====================

@api_router.get("/payments")
async def get_payments(request: Request, group_id: Optional[str] = None):
    """Get payments (excludes soft-deleted)"""
    await get_current_user(request)
    
    query = {"deleted": {"$ne": True}}
    if group_id:
        query["group_id"] = group_id
    
    payments = await db.payments.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return payments

@api_router.post("/payments")
async def create_payment(payment_data: PaymentCreate, request: Request):
    """Create a new payment"""
    user = await get_current_user(request)
    
    payment = Payment(
        payer_id=payment_data.payer_id,
        receiver_id=payment_data.receiver_id,
        amount=payment_data.amount,
        note=payment_data.note,
        group_id=payment_data.group_id,
        created_by=user.user_id
    )
    
    payment_dict = payment.model_dump()
    payment_dict["created_at"] = payment_dict["created_at"].isoformat()
    
    await db.payments.insert_one(payment_dict)
    
    result = await db.payments.find_one({"payment_id": payment.payment_id}, {"_id": 0})
    
    await manager.broadcast(payment_data.group_id, {
        "type": "payment_created",
        "payment": result
    })
    
    return result

@api_router.put("/payments/{payment_id}")
async def update_payment(payment_id: str, payment_data: PaymentUpdate, request: Request):
    """Update a payment"""
    await get_current_user(request)
    
    payment = await db.payments.find_one({"payment_id": payment_id}, {"_id": 0})
    
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    
    update_data = {k: v for k, v in payment_data.model_dump().items() if v is not None}
    
    if update_data:
        await db.payments.update_one(
            {"payment_id": payment_id},
            {"$set": update_data}
        )
    
    result = await db.payments.find_one({"payment_id": payment_id}, {"_id": 0})
    return result

@api_router.delete("/payments/{payment_id}")
async def delete_payment(payment_id: str, request: Request):
    """
    Delete a payment (soft delete with audit trail).
    The payment is marked as deleted and an audit entry is created.
    """
    user = await get_current_user(request)
    
    payment = await db.payments.find_one({"payment_id": payment_id, "deleted": {"$ne": True}}, {"_id": 0})
    
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    
    # Get entity names for audit log
    payer = await db.entities.find_one({"entity_id": payment["payer_id"]}, {"_id": 0})
    receiver = await db.entities.find_one({"entity_id": payment["receiver_id"]}, {"_id": 0})
    
    payer_name = payer["name"] if payer else "Unknown"
    receiver_name = receiver["name"] if receiver else "Unknown"
    
    # Create audit log entry
    audit_entry = {
        "audit_id": f"audit_{uuid.uuid4().hex[:12]}",
        "action": "payment_deleted",
        "record_type": "payment",
        "group_id": payment["group_id"],
        "original_record_id": payment_id,
        "original_data": payment,
        "entity_from_id": payment["payer_id"],
        "entity_from_name": payer_name,
        "entity_to_id": payment["receiver_id"],
        "entity_to_name": receiver_name,
        "amount": payment["amount"],
        "note": payment.get("note"),
        "original_created_at": payment["created_at"],
        "deleted_at": datetime.now(timezone.utc).isoformat(),
        "deleted_by_user_id": user.user_id,
        "deleted_by_user_name": user.name
    }
    
    # Insert audit entry (immutable)
    await db.audit_log.insert_one(audit_entry)
    
    # Soft delete the payment
    await db.payments.update_one(
        {"payment_id": payment_id},
        {"$set": {
            "deleted": True,
            "deleted_at": datetime.now(timezone.utc).isoformat(),
            "deleted_by": user.user_id
        }}
    )
    
    # Broadcast update
    await manager.broadcast(payment["group_id"], {
        "type": "payment_deleted",
        "payment_id": payment_id
    })
    
    return {"message": "Payment deleted", "audit_id": audit_entry["audit_id"]}

# ==================== COMPENSATION / BALANCES ====================

@api_router.get("/groups/{group_id}/balances")
async def get_group_balances(group_id: str, request: Request):
    """
    Calculate net balances for all entities in a group.
    
    Logic:
    - For each pair of entities, calculate net flow
    - If A owes B 20€ and A pays B 30€, then B owes A 10€
    - to_pay = total this entity owes to others (net)
    - to_receive = total others owe to this entity (net)
    """
    await get_current_user(request)
    
    entities = await db.entities.find({"group_id": group_id}, {"_id": 0}).to_list(500)
    debts = await db.debts.find({"group_id": group_id, "deleted": {"$ne": True}}, {"_id": 0}).to_list(500)
    payments = await db.payments.find({"group_id": group_id, "deleted": {"$ne": True}}, {"_id": 0}).to_list(500)
    
    # Build a matrix of net balances between pairs
    # net_flow[A][B] > 0 means A owes B that amount
    # net_flow[A][B] < 0 means B owes A that amount
    net_flow = {}
    
    for entity in entities:
        net_flow[entity["entity_id"]] = {}
    
    # Process debts: debtor owes creditor
    for debt in debts:
        debtor_id = debt["debtor_id"]
        creditor_id = debt["creditor_id"]
        amount = debt["original_amount"]
        
        if debtor_id in net_flow and creditor_id in net_flow:
            # debtor owes creditor, so net_flow[debtor][creditor] increases
            if creditor_id not in net_flow[debtor_id]:
                net_flow[debtor_id][creditor_id] = 0.0
            net_flow[debtor_id][creditor_id] += amount
    
    # Process payments: payer pays receiver (reduces what payer owes to receiver)
    for payment in payments:
        payer_id = payment["payer_id"]
        receiver_id = payment["receiver_id"]
        amount = payment["amount"]
        
        if payer_id in net_flow and receiver_id in net_flow:
            # payer pays receiver, so net_flow[payer][receiver] decreases
            if receiver_id not in net_flow[payer_id]:
                net_flow[payer_id][receiver_id] = 0.0
            net_flow[payer_id][receiver_id] -= amount
    
    # Calculate to_pay and to_receive for each entity
    balances = {}
    for entity in entities:
        entity_id = entity["entity_id"]
        to_pay = 0.0
        to_receive = 0.0
        
        # Check what this entity owes to others
        for other_id, flow in net_flow.get(entity_id, {}).items():
            if flow > 0.01:
                # This entity owes other_id
                to_pay += flow
            elif flow < -0.01:
                # Other entity owes this entity (overpaid)
                to_receive += abs(flow)
        
        # Check what others owe to this entity
        for other_id in net_flow:
            if other_id != entity_id:
                flow = net_flow[other_id].get(entity_id, 0)
                if flow > 0.01:
                    # Other entity owes this entity
                    to_receive += flow
                elif flow < -0.01:
                    # This entity owes other (overpaid by other)
                    to_pay += abs(flow)
        
        # Avoid double counting - use the net_flow matrix properly
        # Recalculate using only one direction
        to_pay = 0.0
        to_receive = 0.0
        
        for other_id in net_flow:
            if other_id == entity_id:
                continue
            
            # Get flow from entity to other
            flow_to_other = net_flow[entity_id].get(other_id, 0)
            # Get flow from other to entity
            flow_from_other = net_flow[other_id].get(entity_id, 0)
            
            # Net: positive means entity owes other, negative means other owes entity
            net = flow_to_other - flow_from_other
            
            if net > 0.01:
                to_pay += net
            elif net < -0.01:
                to_receive += abs(net)
        
        balances[entity_id] = {
            "entity_id": entity_id,
            "name": entity["name"],
            "to_pay": round(to_pay, 2),
            "to_receive": round(to_receive, 2),
            "net_balance": round(to_receive - to_pay, 2)
        }
    
    return list(balances.values())

@api_router.get("/groups/{group_id}/simplified")
async def get_simplified_debts(group_id: str, request: Request):
    """Get simplified debts after compensation algorithm"""
    await get_current_user(request)
    
    entities = await db.entities.find({"group_id": group_id}, {"_id": 0}).to_list(500)
    entity_map = {e["entity_id"]: e["name"] for e in entities}
    
    debts = await db.debts.find({"group_id": group_id, "deleted": {"$ne": True}}, {"_id": 0}).to_list(500)
    payments = await db.payments.find({"group_id": group_id, "deleted": {"$ne": True}}, {"_id": 0}).to_list(500)
    
    net_balances = {}
    for entity in entities:
        net_balances[entity["entity_id"]] = 0.0
    
    for debt in debts:
        net_balances[debt["debtor_id"]] = net_balances.get(debt["debtor_id"], 0) - debt["original_amount"]
        net_balances[debt["creditor_id"]] = net_balances.get(debt["creditor_id"], 0) + debt["original_amount"]
    
    for payment in payments:
        net_balances[payment["payer_id"]] = net_balances.get(payment["payer_id"], 0) + payment["amount"]
        net_balances[payment["receiver_id"]] = net_balances.get(payment["receiver_id"], 0) - payment["amount"]
    
    debtors = [(eid, -bal) for eid, bal in net_balances.items() if bal < -0.01]
    creditors = [(eid, bal) for eid, bal in net_balances.items() if bal > 0.01]
    
    debtors.sort(key=lambda x: -x[1])
    creditors.sort(key=lambda x: -x[1])
    
    simplified = []
    i, j = 0, 0
    
    while i < len(debtors) and j < len(creditors):
        debtor_id, debt_amount = debtors[i]
        creditor_id, credit_amount = creditors[j]
        
        amount = min(debt_amount, credit_amount)
        
        if amount > 0.01:
            simplified.append({
                "debtor_id": debtor_id,
                "debtor_name": entity_map.get(debtor_id, "Unknown"),
                "creditor_id": creditor_id,
                "creditor_name": entity_map.get(creditor_id, "Unknown"),
                "amount": round(amount, 2)
            })
        
        debtors[i] = (debtor_id, debt_amount - amount)
        creditors[j] = (creditor_id, credit_amount - amount)
        
        if debtors[i][1] < 0.01:
            i += 1
        if creditors[j][1] < 0.01:
            j += 1
    
    return simplified

@api_router.get("/groups/{group_id}/summary")
async def get_group_summary(group_id: str, request: Request):
    """Get group summary with natural language"""
    await get_current_user(request)
    
    balances_list = await get_group_balances(group_id, request)
    
    summaries = []
    for balance in balances_list:
        name = balance["name"]
        net = balance["net_balance"]
        
        if net > 0.01:
            summaries.append(f"{name} tem crédito de {net:.2f}€")
        elif net < -0.01:
            summaries.append(f"{name} deve {abs(net):.2f}€")
        else:
            summaries.append(f"{name} está equilibrado")
    
    return {
        "summaries": summaries,
        "balances": balances_list
    }

@api_router.get("/entities/{entity_id}/history")
async def get_entity_history(entity_id: str, request: Request):
    """Get entity history (debts and payments, excludes soft-deleted)"""
    await get_current_user(request)
    
    entity = await db.entities.find_one({"entity_id": entity_id}, {"_id": 0})
    
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")
    
    debts = await db.debts.find(
        {"$or": [{"debtor_id": entity_id}, {"creditor_id": entity_id}], "deleted": {"$ne": True}},
        {"_id": 0}
    ).to_list(500)
    
    payments = await db.payments.find(
        {"$or": [{"payer_id": entity_id}, {"receiver_id": entity_id}], "deleted": {"$ne": True}},
        {"_id": 0}
    ).to_list(500)
    
    to_pay = sum(d["amount"] for d in debts if d["debtor_id"] == entity_id and d["status"] != "paid")
    to_receive = sum(d["amount"] for d in debts if d["creditor_id"] == entity_id and d["status"] != "paid")
    
    return {
        "entity": entity,
        "debts": debts,
        "payments": payments,
        "to_pay": to_pay,
        "to_receive": to_receive,
        "net_balance": to_receive - to_pay
    }

@api_router.get("/groups/{group_id}/audit-history")
async def get_group_audit_history(group_id: str, request: Request):
    """
    Get the audit history for a group.
    Returns all audit log entries (immutable deletion records) for the group.
    """
    await get_current_user(request)
    
    # Verify group exists
    group = await db.groups.find_one({"group_id": group_id}, {"_id": 0})
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    # Get audit logs sorted by deletion date (most recent first)
    audit_logs = await db.audit_log.find(
        {"group_id": group_id},
        {"_id": 0}
    ).sort("deleted_at", -1).to_list(500)
    
    return audit_logs

# ==================== WEBSOCKET ====================

@app.websocket("/ws/{group_id}")
async def websocket_endpoint(websocket: WebSocket, group_id: str):
    await manager.connect(websocket, group_id)
    try:
        while True:
            data = await websocket.receive_text()
            await websocket.send_json({"type": "ack", "data": data})
    except WebSocketDisconnect:
        manager.disconnect(websocket, group_id)

# ==================== HEALTH CHECK ====================

@api_router.get("/")
async def root():
    return {"message": "DebtMate API", "status": "ok"}

@api_router.get("/health")
async def health_check():
    return {
        "status": "healthy", 
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "cors_origins": cors_origins
    }

# Include router AFTER CORS middleware
app.include_router(api_router)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
