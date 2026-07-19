"""
TRENOFIT.AI Backend - FastAPI
AI Fitness Coach with India-first nutrition, AI Daily Decision Engine, and AI Coach chat.
"""
import os
import uuid
import json
import logging
from pathlib import Path
from datetime import datetime, timezone, timedelta, date
from typing import List, Optional, Dict, Any

from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict
import bcrypt
import jwt

from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionRequest
try:
    from emergentintegrations.llm.chat import ImageContent
    HAS_IMAGE = True
except Exception:
    HAS_IMAGE = False
    try:
        from emergentintegrations.llm.chat import FileContentWithMimeType as _FCT
        HAS_IMAGE = True
    except Exception:
        _FCT = None
import base64
import random
import string
from collections import defaultdict

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

MONGO_URL = os.environ['MONGO_URL']
DB_NAME = os.environ['DB_NAME']
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')
JWT_SECRET = os.environ.get('JWT_SECRET', 'change-me')
JWT_ALG = 'HS256'
JWT_EXPIRE_DAYS = 30

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="TRENOFIT.AI API")
api = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
log = logging.getLogger("trenofit")

# ---------------- Utils ----------------
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

def today_str() -> str:
    return date.today().isoformat()

def make_id() -> str:
    return str(uuid.uuid4())

def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()

def verify_pw(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False

def make_token(user_id: str) -> str:
    payload = {"uid": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRE_DAYS)}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)

async def get_current_user(creds: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> dict:
    if not creds or not creds.credentials:
        raise HTTPException(status_code=401, detail="Missing token")
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALG])
        uid = payload.get("uid")
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"id": uid}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

def clean(doc: dict) -> dict:
    if not doc:
        return doc
    doc.pop("_id", None)
    doc.pop("password_hash", None)
    return doc

# ---------------- Models ----------------
class SignupIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: Optional[str] = None

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class ProfileIn(BaseModel):
    model_config = ConfigDict(extra="allow")
    name: Optional[str] = None
    dob: Optional[str] = None
    gender: Optional[str] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    body_fat_pct: Optional[float] = None
    goal: Optional[str] = None
    experience: Optional[str] = None
    equipment: Optional[str] = None
    days_per_week: Optional[int] = None
    session_minutes: Optional[int] = None
    injuries: Optional[List[str]] = None
    dietary_pattern: Optional[str] = None
    allergies: Optional[List[str]] = None
    sleep_target_hours: Optional[float] = None
    stress_baseline: Optional[int] = None
    units: Optional[str] = None
    country: Optional[str] = None
    consent_medical: Optional[bool] = None
    onboarded: Optional[bool] = None

class MealIn(BaseModel):
    name: str
    calories: float
    protein_g: float = 0
    carbs_g: float = 0
    fat_g: float = 0
    fiber_g: float = 0
    portion: Optional[str] = None
    meal_type: Optional[str] = "other"  # breakfast/lunch/dinner/snack
    logged_at: Optional[str] = None

class WaterIn(BaseModel):
    ml: int

class WorkoutSet(BaseModel):
    reps: Optional[int] = None
    weight_kg: Optional[float] = None
    rpe: Optional[float] = None
    duration_sec: Optional[int] = None

class WorkoutExercise(BaseModel):
    name: str
    sets: List[WorkoutSet] = []
    notes: Optional[str] = None

class WorkoutIn(BaseModel):
    session_name: Optional[str] = "Session"
    exercises: List[WorkoutExercise] = []
    duration_min: Optional[int] = None
    perceived_effort: Optional[int] = None
    notes: Optional[str] = None

class SleepIn(BaseModel):
    bedtime: Optional[str] = None
    waketime: Optional[str] = None
    hours: float
    quality: int = Field(ge=1, le=5)
    notes: Optional[str] = None

class RecoveryIn(BaseModel):
    soreness: int = Field(ge=1, le=5)
    energy: int = Field(ge=1, le=5)
    stress: int = Field(ge=1, le=5)
    pain_areas: List[str] = []
    notes: Optional[str] = None

class ChatIn(BaseModel):
    message: str
    thread_id: Optional[str] = None

class WeightIn(BaseModel):
    weight_kg: float

# ---------------- Seed data ----------------
INDIAN_FOODS = [
    # {name, portion, cal, protein, carbs, fat, fiber, tags}
    {"name": "Roti (whole wheat)", "portion": "1 medium (40g)", "calories": 110, "protein_g": 3.5, "carbs_g": 22, "fat_g": 1.5, "fiber_g": 3, "tags": ["indian", "vegetarian"]},
    {"name": "Chapati (thin)", "portion": "1 medium (35g)", "calories": 95, "protein_g": 3, "carbs_g": 19, "fat_g": 1, "fiber_g": 2.5, "tags": ["indian", "vegetarian"]},
    {"name": "Naan (plain)", "portion": "1 piece (90g)", "calories": 260, "protein_g": 8, "carbs_g": 45, "fat_g": 5, "fiber_g": 2, "tags": ["indian", "vegetarian"]},
    {"name": "Basmati rice (cooked)", "portion": "1 cup (150g)", "calories": 205, "protein_g": 4.3, "carbs_g": 45, "fat_g": 0.5, "fiber_g": 0.6, "tags": ["indian", "vegan"]},
    {"name": "Brown rice (cooked)", "portion": "1 cup (195g)", "calories": 216, "protein_g": 5, "carbs_g": 45, "fat_g": 1.8, "fiber_g": 3.5, "tags": ["indian", "vegan"]},
    {"name": "Dal (yellow, cooked)", "portion": "1 katori (150g)", "calories": 180, "protein_g": 12, "carbs_g": 25, "fat_g": 3, "fiber_g": 6, "tags": ["indian", "vegetarian"]},
    {"name": "Rajma (kidney beans curry)", "portion": "1 katori (150g)", "calories": 210, "protein_g": 13, "carbs_g": 30, "fat_g": 4, "fiber_g": 7, "tags": ["indian", "vegetarian"]},
    {"name": "Chole (chickpea curry)", "portion": "1 katori (150g)", "calories": 230, "protein_g": 11, "carbs_g": 32, "fat_g": 6, "fiber_g": 8, "tags": ["indian", "vegetarian"]},
    {"name": "Paneer tikka", "portion": "6 pieces (100g)", "calories": 270, "protein_g": 18, "carbs_g": 6, "fat_g": 20, "fiber_g": 1, "tags": ["indian", "vegetarian"]},
    {"name": "Paneer bhurji", "portion": "1 katori (150g)", "calories": 320, "protein_g": 20, "carbs_g": 8, "fat_g": 24, "fiber_g": 2, "tags": ["indian", "vegetarian"]},
    {"name": "Aloo sabzi", "portion": "1 katori (150g)", "calories": 190, "protein_g": 4, "carbs_g": 28, "fat_g": 7, "fiber_g": 4, "tags": ["indian", "vegan"]},
    {"name": "Palak paneer", "portion": "1 katori (150g)", "calories": 280, "protein_g": 14, "carbs_g": 12, "fat_g": 20, "fiber_g": 5, "tags": ["indian", "vegetarian"]},
    {"name": "Chicken curry", "portion": "1 katori (150g)", "calories": 290, "protein_g": 24, "carbs_g": 8, "fat_g": 18, "fiber_g": 2, "tags": ["indian"]},
    {"name": "Butter chicken", "portion": "1 katori (150g)", "calories": 340, "protein_g": 22, "carbs_g": 12, "fat_g": 22, "fiber_g": 2, "tags": ["indian"]},
    {"name": "Tandoori chicken", "portion": "2 pieces (150g)", "calories": 260, "protein_g": 32, "carbs_g": 4, "fat_g": 12, "fiber_g": 0.5, "tags": ["indian"]},
    {"name": "Egg curry", "portion": "2 eggs + gravy", "calories": 260, "protein_g": 16, "carbs_g": 8, "fat_g": 18, "fiber_g": 2, "tags": ["indian"]},
    {"name": "Boiled egg", "portion": "1 large", "calories": 78, "protein_g": 6.3, "carbs_g": 0.6, "fat_g": 5.3, "fiber_g": 0, "tags": ["global"]},
    {"name": "Omelette (2 eggs)", "portion": "2 eggs", "calories": 180, "protein_g": 13, "carbs_g": 1, "fat_g": 14, "fiber_g": 0, "tags": ["global"]},
    {"name": "Idli", "portion": "2 pieces (100g)", "calories": 130, "protein_g": 4, "carbs_g": 27, "fat_g": 0.5, "fiber_g": 1.5, "tags": ["indian", "vegan"]},
    {"name": "Dosa (plain)", "portion": "1 medium (80g)", "calories": 170, "protein_g": 4, "carbs_g": 28, "fat_g": 4, "fiber_g": 1.5, "tags": ["indian", "vegan"]},
    {"name": "Masala dosa", "portion": "1 medium", "calories": 250, "protein_g": 6, "carbs_g": 40, "fat_g": 7, "fiber_g": 3, "tags": ["indian", "vegetarian"]},
    {"name": "Upma", "portion": "1 katori (150g)", "calories": 220, "protein_g": 6, "carbs_g": 34, "fat_g": 7, "fiber_g": 3, "tags": ["indian", "vegetarian"]},
    {"name": "Poha", "portion": "1 plate (150g)", "calories": 250, "protein_g": 5, "carbs_g": 40, "fat_g": 8, "fiber_g": 2, "tags": ["indian", "vegetarian"]},
    {"name": "Paratha (aloo)", "portion": "1 medium", "calories": 280, "protein_g": 6, "carbs_g": 36, "fat_g": 12, "fiber_g": 4, "tags": ["indian", "vegetarian"]},
    {"name": "Vegetable biryani", "portion": "1 plate (250g)", "calories": 380, "protein_g": 9, "carbs_g": 60, "fat_g": 12, "fiber_g": 4, "tags": ["indian", "vegetarian"]},
    {"name": "Chicken biryani", "portion": "1 plate (300g)", "calories": 480, "protein_g": 28, "carbs_g": 55, "fat_g": 16, "fiber_g": 3, "tags": ["indian"]},
    {"name": "Sambar", "portion": "1 katori (150g)", "calories": 140, "protein_g": 7, "carbs_g": 20, "fat_g": 3, "fiber_g": 5, "tags": ["indian", "vegan"]},
    {"name": "Rasam", "portion": "1 katori (150g)", "calories": 60, "protein_g": 3, "carbs_g": 10, "fat_g": 1, "fiber_g": 2, "tags": ["indian", "vegan"]},
    {"name": "Curd (dahi)", "portion": "1 katori (150g)", "calories": 100, "protein_g": 6, "carbs_g": 8, "fat_g": 5, "fiber_g": 0, "tags": ["indian", "vegetarian"]},
    {"name": "Buttermilk (chaas)", "portion": "1 glass (250ml)", "calories": 65, "protein_g": 4, "carbs_g": 8, "fat_g": 2, "fiber_g": 0, "tags": ["indian", "vegetarian"]},
    {"name": "Lassi (sweet)", "portion": "1 glass (250ml)", "calories": 220, "protein_g": 6, "carbs_g": 32, "fat_g": 6, "fiber_g": 0, "tags": ["indian", "vegetarian"]},
    {"name": "Chai (with milk & sugar)", "portion": "1 cup (150ml)", "calories": 90, "protein_g": 2, "carbs_g": 12, "fat_g": 3, "fiber_g": 0, "tags": ["indian", "vegetarian"]},
    {"name": "Milk (toned)", "portion": "1 glass (200ml)", "calories": 120, "protein_g": 6, "carbs_g": 10, "fat_g": 6, "fiber_g": 0, "tags": ["global"]},
    {"name": "Almonds", "portion": "10 pieces (12g)", "calories": 70, "protein_g": 2.5, "carbs_g": 2.5, "fat_g": 6, "fiber_g": 1.5, "tags": ["global"]},
    {"name": "Banana", "portion": "1 medium (120g)", "calories": 105, "protein_g": 1.3, "carbs_g": 27, "fat_g": 0.4, "fiber_g": 3.1, "tags": ["global"]},
    {"name": "Apple", "portion": "1 medium (180g)", "calories": 95, "protein_g": 0.5, "carbs_g": 25, "fat_g": 0.3, "fiber_g": 4.4, "tags": ["global"]},
    {"name": "Mango", "portion": "1 cup sliced (165g)", "calories": 100, "protein_g": 1.4, "carbs_g": 25, "fat_g": 0.6, "fiber_g": 2.6, "tags": ["indian", "global"]},
    {"name": "Peanut butter", "portion": "1 tbsp (16g)", "calories": 95, "protein_g": 4, "carbs_g": 3, "fat_g": 8, "fiber_g": 1, "tags": ["global"]},
    {"name": "Whey protein scoop", "portion": "1 scoop (30g)", "calories": 120, "protein_g": 24, "carbs_g": 3, "fat_g": 1.5, "fiber_g": 0, "tags": ["global"]},
    {"name": "Grilled chicken breast", "portion": "100g", "calories": 165, "protein_g": 31, "carbs_g": 0, "fat_g": 3.6, "fiber_g": 0, "tags": ["global"]},
    {"name": "Salmon (grilled)", "portion": "100g", "calories": 208, "protein_g": 22, "carbs_g": 0, "fat_g": 13, "fiber_g": 0, "tags": ["global"]},
    {"name": "Oats (cooked)", "portion": "1 bowl (240g)", "calories": 160, "protein_g": 6, "carbs_g": 28, "fat_g": 3, "fiber_g": 4, "tags": ["global"]},
    {"name": "Sprouts (moong)", "portion": "1 katori (100g)", "calories": 105, "protein_g": 8, "carbs_g": 20, "fat_g": 0.5, "fiber_g": 4, "tags": ["indian", "vegan"]},
    {"name": "Salad (mixed veg)", "portion": "1 bowl (150g)", "calories": 70, "protein_g": 3, "carbs_g": 12, "fat_g": 1, "fiber_g": 4, "tags": ["global", "vegan"]},
    {"name": "Samosa", "portion": "1 piece (60g)", "calories": 260, "protein_g": 4, "carbs_g": 30, "fat_g": 14, "fiber_g": 2, "tags": ["indian", "vegetarian"]},
    {"name": "Vada pav", "portion": "1 piece", "calories": 290, "protein_g": 7, "carbs_g": 42, "fat_g": 11, "fiber_g": 3, "tags": ["indian", "vegetarian"]},
    {"name": "Pav bhaji", "portion": "1 plate", "calories": 400, "protein_g": 10, "carbs_g": 55, "fat_g": 16, "fiber_g": 6, "tags": ["indian", "vegetarian"]},
    {"name": "Roasted chana", "portion": "1 katori (50g)", "calories": 160, "protein_g": 10, "carbs_g": 25, "fat_g": 3, "fiber_g": 6, "tags": ["indian", "vegan"]},
    {"name": "Fish curry", "portion": "1 katori (150g)", "calories": 240, "protein_g": 22, "carbs_g": 6, "fat_g": 14, "fiber_g": 1, "tags": ["indian"]},
    {"name": "Ghee", "portion": "1 tsp (5g)", "calories": 45, "protein_g": 0, "carbs_g": 0, "fat_g": 5, "fiber_g": 0, "tags": ["indian", "vegetarian"]},
]

EXERCISES = [
    {"name": "Barbell Back Squat", "category": "legs", "equipment": "barbell"},
    {"name": "Bench Press", "category": "chest", "equipment": "barbell"},
    {"name": "Deadlift", "category": "back", "equipment": "barbell"},
    {"name": "Overhead Press", "category": "shoulders", "equipment": "barbell"},
    {"name": "Barbell Row", "category": "back", "equipment": "barbell"},
    {"name": "Pull-up", "category": "back", "equipment": "bodyweight"},
    {"name": "Push-up", "category": "chest", "equipment": "bodyweight"},
    {"name": "Dumbbell Curl", "category": "arms", "equipment": "dumbbell"},
    {"name": "Tricep Dip", "category": "arms", "equipment": "bodyweight"},
    {"name": "Lunge", "category": "legs", "equipment": "bodyweight"},
    {"name": "Leg Press", "category": "legs", "equipment": "machine"},
    {"name": "Romanian Deadlift", "category": "legs", "equipment": "barbell"},
    {"name": "Plank", "category": "core", "equipment": "bodyweight"},
    {"name": "Russian Twist", "category": "core", "equipment": "bodyweight"},
    {"name": "Running", "category": "cardio", "equipment": "none"},
    {"name": "Cycling", "category": "cardio", "equipment": "bike"},
    {"name": "Jump Rope", "category": "cardio", "equipment": "rope"},
    {"name": "Yoga Flow", "category": "mobility", "equipment": "none"},
    {"name": "Surya Namaskar", "category": "mobility", "equipment": "none"},
    {"name": "Walking", "category": "cardio", "equipment": "none"},
]

@app.on_event("startup")
async def seed():
    if await db.food_items.count_documents({}) == 0:
        docs = [{"id": make_id(), **f} for f in INDIAN_FOODS]
        await db.food_items.insert_many(docs)
        log.info(f"Seeded {len(docs)} foods")
    if await db.exercise_items.count_documents({}) == 0:
        docs = [{"id": make_id(), **e} for e in EXERCISES]
        await db.exercise_items.insert_many(docs)
        log.info(f"Seeded {len(docs)} exercises")

# ---------------- Auth ----------------
@api.post("/auth/signup")
async def signup(body: SignupIn):
    exists = await db.users.find_one({"email": body.email.lower()})
    if exists:
        raise HTTPException(400, "Email already registered")
    uid = make_id()
    doc = {
        "id": uid,
        "email": body.email.lower(),
        "password_hash": hash_pw(body.password),
        "name": body.name or body.email.split("@")[0],
        "created_at": now_iso(),
        "onboarded": False,
        "xp": 0,
        "streak": 0,
        "last_active": today_str(),
    }
    await db.users.insert_one(doc)
    return {"token": make_token(uid), "user": clean({**doc})}

@api.post("/auth/login")
async def login(body: LoginIn):
    user = await db.users.find_one({"email": body.email.lower()})
    if not user or not verify_pw(body.password, user.get("password_hash", "")):
        raise HTTPException(401, "Invalid credentials")
    return {"token": make_token(user["id"]), "user": clean({**user})}

@api.post("/auth/google")
async def google_auth(body: dict):
    """Emergent Managed Google Auth completion. Body: {email, name, picture, session_token}."""
    email = (body.get("email") or "").lower()
    name = body.get("name") or email.split("@")[0]
    if not email:
        raise HTTPException(400, "Missing email")
    user = await db.users.find_one({"email": email})
    if not user:
        uid = make_id()
        doc = {
            "id": uid, "email": email, "name": name,
            "picture": body.get("picture"),
            "password_hash": "",
            "created_at": now_iso(),
            "onboarded": False, "xp": 0, "streak": 0,
            "last_active": today_str(),
            "google": True,
        }
        await db.users.insert_one(doc)
        user = doc
    return {"token": make_token(user["id"]), "user": clean({**user})}

@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return {"user": clean(user)}

# ---------------- Profile ----------------
@api.put("/profile")
async def update_profile(body: ProfileIn, user: dict = Depends(get_current_user)):
    updates = {k: v for k, v in body.model_dump(exclude_none=True).items()}
    if updates:
        await db.users.update_one({"id": user["id"]}, {"$set": updates})
    updated = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password_hash": 0})
    return {"user": clean(updated)}

# ---------------- Foods ----------------
@api.get("/foods/search")
async def search_foods(q: str = "", limit: int = 25):
    query = {}
    if q:
        query = {"name": {"$regex": q, "$options": "i"}}
    items = await db.food_items.find(query, {"_id": 0}).limit(limit).to_list(limit)
    # sort so indian tag first
    items.sort(key=lambda x: (0 if "indian" in x.get("tags", []) else 1, x["name"]))
    return {"items": items}

# ---------------- Exercises ----------------
@api.get("/exercises")
async def list_exercises():
    items = await db.exercise_items.find({}, {"_id": 0}).to_list(200)
    return {"items": items}

# ---------------- Logs ----------------
def _award_xp_and_streak(user_id: str, xp: int = 10):
    async def _do():
        u = await db.users.find_one({"id": user_id}, {"_id": 0})
        if not u:
            return
        last = u.get("last_active") or today_str()
        streak = u.get("streak", 0)
        today = today_str()
        if last != today:
            # if yesterday, extend; else reset to 1
            try:
                y = (date.today() - timedelta(days=1)).isoformat()
                streak = (streak + 1) if last == y else 1
            except Exception:
                streak = 1
        await db.users.update_one(
            {"id": user_id},
            {"$inc": {"xp": xp}, "$set": {"last_active": today, "streak": streak}}
        )
    return _do

@api.post("/logs/meal")
async def log_meal(body: MealIn, user: dict = Depends(get_current_user)):
    doc = {"id": make_id(), "user_id": user["id"], **body.model_dump(),
           "logged_at": body.logged_at or now_iso(), "date": today_str()}
    await db.logs_meals.insert_one(doc)
    await _award_xp_and_streak(user["id"], 5)()
    doc.pop("_id", None)
    return doc

@api.get("/logs/meal")
async def list_meals(days: int = 1, user: dict = Depends(get_current_user)):
    since = (date.today() - timedelta(days=days-1)).isoformat()
    items = await db.logs_meals.find(
        {"user_id": user["id"], "date": {"$gte": since}}, {"_id": 0}
    ).sort("logged_at", -1).to_list(500)
    return {"items": items}

@api.delete("/logs/meal/{meal_id}")
async def delete_meal(meal_id: str, user: dict = Depends(get_current_user)):
    await db.logs_meals.delete_one({"id": meal_id, "user_id": user["id"]})
    return {"ok": True}

@api.post("/logs/water")
async def log_water(body: WaterIn, user: dict = Depends(get_current_user)):
    doc = {"id": make_id(), "user_id": user["id"], "ml": body.ml,
           "logged_at": now_iso(), "date": today_str()}
    await db.logs_water.insert_one(doc)
    return doc | {"_id": None} and {"id": doc["id"], "ml": body.ml}

@api.get("/logs/water")
async def list_water(user: dict = Depends(get_current_user)):
    items = await db.logs_water.find(
        {"user_id": user["id"], "date": today_str()}, {"_id": 0}
    ).to_list(200)
    return {"items": items, "total_ml": sum(i["ml"] for i in items)}

@api.post("/logs/workout")
async def log_workout(body: WorkoutIn, user: dict = Depends(get_current_user)):
    doc = {"id": make_id(), "user_id": user["id"], **body.model_dump(),
           "logged_at": now_iso(), "date": today_str()}
    await db.logs_workouts.insert_one(doc)
    await _award_xp_and_streak(user["id"], 20)()
    doc.pop("_id", None)
    return doc

@api.get("/logs/workout")
async def list_workouts(days: int = 14, user: dict = Depends(get_current_user)):
    since = (date.today() - timedelta(days=days-1)).isoformat()
    items = await db.logs_workouts.find(
        {"user_id": user["id"], "date": {"$gte": since}}, {"_id": 0}
    ).sort("logged_at", -1).to_list(500)
    return {"items": items}

@api.post("/logs/sleep")
async def log_sleep(body: SleepIn, user: dict = Depends(get_current_user)):
    doc = {"id": make_id(), "user_id": user["id"], **body.model_dump(),
           "logged_at": now_iso(), "date": today_str()}
    await db.logs_sleep.insert_one(doc)
    await _award_xp_and_streak(user["id"], 5)()
    doc.pop("_id", None)
    return doc

@api.get("/logs/sleep")
async def list_sleep(days: int = 14, user: dict = Depends(get_current_user)):
    since = (date.today() - timedelta(days=days-1)).isoformat()
    items = await db.logs_sleep.find(
        {"user_id": user["id"], "date": {"$gte": since}}, {"_id": 0}
    ).sort("logged_at", -1).to_list(500)
    return {"items": items}

@api.post("/logs/recovery")
async def log_recovery(body: RecoveryIn, user: dict = Depends(get_current_user)):
    doc = {"id": make_id(), "user_id": user["id"], **body.model_dump(),
           "logged_at": now_iso(), "date": today_str()}
    await db.logs_recovery.insert_one(doc)
    await _award_xp_and_streak(user["id"], 5)()
    doc.pop("_id", None)
    return doc

@api.get("/logs/recovery")
async def list_recovery(days: int = 14, user: dict = Depends(get_current_user)):
    since = (date.today() - timedelta(days=days-1)).isoformat()
    items = await db.logs_recovery.find(
        {"user_id": user["id"], "date": {"$gte": since}}, {"_id": 0}
    ).sort("logged_at", -1).to_list(500)
    return {"items": items}

@api.post("/logs/weight")
async def log_weight(body: WeightIn, user: dict = Depends(get_current_user)):
    doc = {"id": make_id(), "user_id": user["id"], "weight_kg": body.weight_kg,
           "logged_at": now_iso(), "date": today_str()}
    await db.logs_weight.insert_one(doc)
    await db.users.update_one({"id": user["id"]}, {"$set": {"weight_kg": body.weight_kg}})
    doc.pop("_id", None)
    return doc

@api.get("/logs/weight")
async def list_weight(days: int = 90, user: dict = Depends(get_current_user)):
    since = (date.today() - timedelta(days=days-1)).isoformat()
    items = await db.logs_weight.find(
        {"user_id": user["id"], "date": {"$gte": since}}, {"_id": 0}
    ).sort("logged_at", 1).to_list(500)
    return {"items": items}

# ---------------- Metrics ----------------
def compute_targets(user: dict) -> Dict[str, Any]:
    """Compute daily calorie and macro targets based on profile."""
    weight = user.get("weight_kg") or 70
    height = user.get("height_cm") or 170
    age = 30
    if user.get("dob"):
        try:
            born = datetime.fromisoformat(user["dob"]).date()
            age = date.today().year - born.year
        except Exception:
            pass
    gender = (user.get("gender") or "").lower()
    # Mifflin-St Jeor
    if gender.startswith("f"):
        bmr = 10 * weight + 6.25 * height - 5 * age - 161
    else:
        bmr = 10 * weight + 6.25 * height - 5 * age + 5
    activity = {"new": 1.35, "intermediate": 1.5, "advanced": 1.65}.get(user.get("experience", "intermediate"), 1.45)
    tdee = bmr * activity
    goal = (user.get("goal") or "maintain").lower()
    if "fat" in goal or "loss" in goal:
        target = tdee - 400
    elif "muscle" in goal or "gain" in goal:
        target = tdee + 300
    elif "recomp" in goal:
        target = tdee - 150
    else:
        target = tdee
    target = int(round(target))
    protein_g = int(round(weight * 1.8))
    fat_g = int(round(weight * 0.9))
    carbs_g = max(50, int(round((target - protein_g * 4 - fat_g * 9) / 4)))
    water_ml = int(round(weight * 35))
    return {
        "calories": target, "protein_g": protein_g, "carbs_g": carbs_g, "fat_g": fat_g,
        "water_ml": water_ml, "steps": 8000, "sleep_hours": user.get("sleep_target_hours") or 8,
        "bmr": int(bmr), "tdee": int(tdee)
    }

def compute_recovery(sleep_logs: List[dict], recovery_logs: List[dict], workouts_recent: List[dict]) -> Dict[str, Any]:
    factors = []
    score = 60
    # sleep last night
    if sleep_logs:
        s = sleep_logs[0]
        hours = s.get("hours", 7)
        quality = s.get("quality", 3)
        sleep_score = min(30, int(hours * 3 + quality * 2))
        score += sleep_score - 15
        factors.append({"factor": "Sleep", "detail": f"{hours}h, quality {quality}/5", "impact": sleep_score - 15})
    else:
        factors.append({"factor": "Sleep", "detail": "No sleep logged", "impact": -5})
        score -= 5
    # recovery check-in
    if recovery_logs:
        r = recovery_logs[0]
        # lower soreness/stress + higher energy = better
        rec_delta = (r.get("energy", 3) - 3) * 5 - (r.get("soreness", 3) - 3) * 4 - (r.get("stress", 3) - 3) * 3
        score += rec_delta
        factors.append({"factor": "Body check-in",
                         "detail": f"Energy {r.get('energy')}/5 · Soreness {r.get('soreness')}/5 · Stress {r.get('stress')}/5",
                         "impact": rec_delta})
    else:
        factors.append({"factor": "Body check-in", "detail": "Not logged today", "impact": 0})
    # training load recent 3 days
    recent_days = set()
    for w in workouts_recent[:5]:
        recent_days.add(w.get("date"))
    if len(recent_days) >= 3:
        score -= 8
        factors.append({"factor": "Training load", "detail": f"{len(recent_days)} sessions in last 5 days", "impact": -8})
    elif len(recent_days) == 0:
        factors.append({"factor": "Training load", "detail": "Fully rested", "impact": 5})
        score += 5
    else:
        factors.append({"factor": "Training load", "detail": f"{len(recent_days)} sessions recently", "impact": 0})
    score = max(15, min(99, score))
    if score >= 75:
        state = "green"
    elif score >= 55:
        state = "amber"
    else:
        state = "red"
    return {"score": score, "state": state, "factors": factors}

@api.get("/metrics/today")
async def metrics_today(user: dict = Depends(get_current_user)):
    today = today_str()
    meals = await db.logs_meals.find({"user_id": user["id"], "date": today}, {"_id": 0}).to_list(200)
    water = await db.logs_water.find({"user_id": user["id"], "date": today}, {"_id": 0}).to_list(200)
    sleep = await db.logs_sleep.find({"user_id": user["id"]}, {"_id": 0}).sort("logged_at", -1).to_list(3)
    recovery = await db.logs_recovery.find({"user_id": user["id"], "date": today}, {"_id": 0}).sort("logged_at", -1).to_list(1)
    workouts_recent = await db.logs_workouts.find({"user_id": user["id"]}, {"_id": 0}).sort("logged_at", -1).to_list(5)
    targets = compute_targets(user)
    totals = {"calories": 0, "protein_g": 0, "carbs_g": 0, "fat_g": 0, "fiber_g": 0}
    for m in meals:
        for k in totals:
            totals[k] += m.get(k, 0) or 0
    water_total = sum(w["ml"] for w in water)
    rec = compute_recovery(sleep, recovery, workouts_recent)
    last_sleep = sleep[0] if sleep else None
    return {
        "date": today,
        "targets": targets,
        "totals": totals,
        "water_ml": water_total,
        "recovery": rec,
        "last_sleep": last_sleep,
        "meals_today": meals,
        "streak": user.get("streak", 0),
        "xp": user.get("xp", 0),
    }

# ---------------- AI Daily Decision ----------------
def _summarize_context(user: dict, sleep: List[dict], recovery: List[dict], workouts: List[dict], meals_today: List[dict], targets: dict) -> str:
    parts = []
    parts.append(f"Name: {user.get('name')}. Goal: {user.get('goal')}. Experience: {user.get('experience')}. "
                 f"Equipment: {user.get('equipment')}. Days/week: {user.get('days_per_week')}. "
                 f"Session: {user.get('session_minutes')}min. Diet: {user.get('dietary_pattern')}. "
                 f"Injuries: {user.get('injuries') or 'none'}. Country: {user.get('country') or 'India'}.")
    parts.append(f"Targets today: {targets['calories']} kcal, {targets['protein_g']}g protein, water {targets['water_ml']}ml, sleep {targets['sleep_hours']}h.")
    if sleep:
        s = sleep[0]
        parts.append(f"Last sleep: {s.get('hours')}h quality {s.get('quality')}/5.")
    else:
        parts.append("Last sleep: not logged.")
    if recovery:
        r = recovery[0]
        parts.append(f"Body check-in: energy {r.get('energy')}/5, soreness {r.get('soreness')}/5, stress {r.get('stress')}/5, pain areas: {r.get('pain_areas') or 'none'}.")
    else:
        parts.append("Body check-in: not done today.")
    if workouts:
        recent = [f"{w.get('date')}: {w.get('session_name')} ({len(w.get('exercises', []))} ex)" for w in workouts[:5]]
        parts.append("Recent workouts: " + "; ".join(recent))
    else:
        parts.append("Recent workouts: none in last 14 days.")
    if meals_today:
        parts.append(f"Meals today so far: {len(meals_today)} entries.")
    return "\n".join(parts)

@api.post("/ai/daily-decision")
async def ai_daily_decision(user: dict = Depends(get_current_user), force: bool = False):
    today = today_str()
    if not force:
        cached = await db.daily_decisions.find_one({"user_id": user["id"], "date": today}, {"_id": 0})
        if cached:
            return cached
    sleep = await db.logs_sleep.find({"user_id": user["id"]}, {"_id": 0}).sort("logged_at", -1).to_list(3)
    recovery = await db.logs_recovery.find({"user_id": user["id"], "date": today}, {"_id": 0}).sort("logged_at", -1).to_list(1)
    workouts = await db.logs_workouts.find({"user_id": user["id"]}, {"_id": 0}).sort("logged_at", -1).to_list(10)
    meals_today = await db.logs_meals.find({"user_id": user["id"], "date": today}, {"_id": 0}).to_list(50)
    targets = compute_targets(user)
    context = _summarize_context(user, sleep, recovery, workouts, meals_today, targets)
    rec = compute_recovery(sleep, recovery, workouts)

    system = (
        "You are TRENOFIT.AI, an elite AI fitness coach for an Indian-first mobile fitness app. "
        "You reason like a real personal coach who remembers the user. "
        "You will output STRICT JSON only, no markdown, no prose outside JSON. "
        "Tone: calm, intelligent, encouraging, gender-neutral. Never diet-culture language. "
        "Prefer Indian foods and portions (roti, dal, sabzi, paneer, sprouts, curd, chana). "
        "Schema: {\"mode\": one of [\"train\", \"train_light\", \"active_recovery\", \"rest\", \"deload\"], "
        "\"headline\": short plain-language recommendation (max 90 chars), "
        "\"reasoning\": 2-3 sentences plain English explaining why, "
        "\"workout_suggestion\": {\"focus\": string, \"duration_min\": int, \"intensity\": one of [\"low\",\"moderate\",\"high\"], \"notes\": string}, "
        "\"nutrition_focus\": string (India-first, 1-2 sentences), "
        "\"sleep_focus\": string, "
        "\"hydration_focus\": string, "
        "\"risks\": array of short strings (may be empty), "
        "\"confidence\": float 0..1}."
    )
    user_msg = f"User context:\n{context}\n\nComputed recovery: {rec['score']}/100 ({rec['state']}). Factors: {rec['factors']}.\n\nReturn the JSON decision."
    fallback = {
        "user_id": user["id"], "date": today,
        "mode": "train_light" if rec["state"] == "amber" else ("rest" if rec["state"] == "red" else "train"),
        "headline": "Balanced session recommended based on your recovery.",
        "reasoning": "Based on your recent sleep, body check-in and training frequency, a moderate approach fits today.",
        "workout_suggestion": {"focus": "Full body strength", "duration_min": user.get("session_minutes") or 45,
                                 "intensity": "moderate", "notes": "Warm up 5-8 min, 4-5 compound lifts, RPE 7."},
        "nutrition_focus": "Aim for protein at every meal (dal, paneer, curd, eggs, chicken). Include 1 katori sabzi + 2 roti or 1 cup rice.",
        "sleep_focus": "Wind down 45 min before bed. Avoid screens.",
        "hydration_focus": f"Sip water through the day, target {targets['water_ml']}ml.",
        "risks": [],
        "confidence": 0.65,
        "recovery": rec,
        "targets": targets,
        "generated_at": now_iso(),
        "source": "fallback",
    }

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"decision-{user['id']}-{today}",
            system_message=system,
        ).with_model("openai", "gpt-4o-mini")
        resp = await chat.send_message(UserMessage(text=user_msg))
        text = resp if isinstance(resp, str) else str(resp)
        text = text.strip()
        # strip markdown fences
        if text.startswith("```"):
            text = text.strip("`")
            if text.startswith("json"):
                text = text[4:]
        parsed = json.loads(text)
        parsed.update({
            "user_id": user["id"],
            "date": today,
            "recovery": rec,
            "targets": targets,
            "generated_at": now_iso(),
            "source": "llm",
        })
        await db.daily_decisions.update_one(
            {"user_id": user["id"], "date": today},
            {"$set": parsed}, upsert=True
        )
        return {k: v for k, v in parsed.items() if k != "_id"}
    except Exception as e:
        log.warning(f"AI decision fallback: {e}")
        await db.daily_decisions.update_one(
            {"user_id": user["id"], "date": today},
            {"$set": fallback}, upsert=True
        )
        return fallback

# ---------------- AI Chat ----------------
@api.post("/ai/chat")
async def ai_chat(body: ChatIn, user: dict = Depends(get_current_user)):
    thread_id = body.thread_id or make_id()
    # Load or create thread
    thread = await db.chat_threads.find_one({"id": thread_id, "user_id": user["id"]}, {"_id": 0})
    history = thread["messages"] if thread else []

    # Build context of user data
    today = today_str()
    sleep = await db.logs_sleep.find({"user_id": user["id"]}, {"_id": 0}).sort("logged_at", -1).to_list(3)
    recovery = await db.logs_recovery.find({"user_id": user["id"]}, {"_id": 0}).sort("logged_at", -1).to_list(3)
    workouts = await db.logs_workouts.find({"user_id": user["id"]}, {"_id": 0}).sort("logged_at", -1).to_list(5)
    meals_today = await db.logs_meals.find({"user_id": user["id"], "date": today}, {"_id": 0}).to_list(30)
    targets = compute_targets(user)
    context = _summarize_context(user, sleep, recovery, workouts, meals_today, targets)

    system = (
        "You are TRENOFIT.AI Coach — a calm, knowledgeable, gender-neutral personal fitness coach for Indian users. "
        "You have access to the user's real logged data (below). Reference specifics when relevant. "
        "Prefer Indian foods, portions (katori, roti, thali), and language. "
        "Never use diet-culture words like 'cheat meal' or 'bad food'. Never give medical diagnoses. "
        "Keep replies short (2-6 sentences), warm, and actionable. Ask a follow-up only if needed.\n\n"
        f"USER CONTEXT:\n{context}"
    )

    fallback_reply = "I'm having trouble connecting right now. Based on your recent logs, keep protein steady across meals, aim for 7-8h sleep, and if you feel sore, do a light 20-30 min mobility session today."
    reply = fallback_reply
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"chat-{thread_id}",
            system_message=system,
        ).with_model("openai", "gpt-4o-mini")
        # Replay history
        for msg in history[-10:]:
            if msg["role"] == "user":
                await chat.send_message(UserMessage(text=msg["content"]))
        resp = await chat.send_message(UserMessage(text=body.message))
        reply = resp if isinstance(resp, str) else str(resp)
    except Exception as e:
        log.warning(f"AI chat fallback: {e}")

    now = now_iso()
    new_msgs = history + [
        {"role": "user", "content": body.message, "at": now},
        {"role": "assistant", "content": reply, "at": now},
    ]
    title = thread.get("title") if thread else (body.message[:40] + ("..." if len(body.message) > 40 else ""))
    await db.chat_threads.update_one(
        {"id": thread_id, "user_id": user["id"]},
        {"$set": {
            "id": thread_id, "user_id": user["id"], "title": title,
            "messages": new_msgs, "updated_at": now,
        }, "$setOnInsert": {"created_at": now}},
        upsert=True,
    )
    return {"thread_id": thread_id, "reply": reply, "title": title}

@api.get("/ai/threads")
async def list_threads(user: dict = Depends(get_current_user)):
    threads = await db.chat_threads.find(
        {"user_id": user["id"]}, {"_id": 0, "messages": 0}
    ).sort("updated_at", -1).to_list(50)
    return {"items": threads}

@api.get("/ai/threads/{thread_id}")
async def get_thread(thread_id: str, user: dict = Depends(get_current_user)):
    t = await db.chat_threads.find_one({"id": thread_id, "user_id": user["id"]}, {"_id": 0})
    if not t:
        raise HTTPException(404, "Not found")
    return t

# ---------------- Vision: Photo Food Scan ----------------
class ScanIn(BaseModel):
    image_base64: str
    hint: Optional[str] = None

@api.post("/vision/food-scan")
async def food_scan(body: ScanIn, user: dict = Depends(get_current_user)):
    img_b64 = body.image_base64 or ""
    if "," in img_b64[:64]:
        img_b64 = img_b64.split(",", 1)[1]
    if not img_b64:
        raise HTTPException(400, "image_base64 required")

    system = (
        "You are an expert food identification AI for an India-first fitness app. "
        "Given a food photo, identify each visible item and estimate portion size in grams. "
        "Prefer Indian food names when applicable (roti, dal, paneer, sabzi, rice, curd, etc.). "
        "Output STRICT JSON only. Schema: {\"items\": [{\"name\": string, \"portion\": string (e.g. '1 katori (150g)'), "
        "\"grams\": number, \"calories\": number, \"protein_g\": number, \"carbs_g\": number, \"fat_g\": number, \"fiber_g\": number, \"confidence\": number 0..1}], "
        "\"total_calories\": number, \"note\": string (short summary)}. "
        "Estimates should reflect typical Indian portion sizes. Never refuse; if unsure, make best guess with lower confidence."
    )
    prompt = "Identify all food items in this image and return the JSON."
    if body.hint:
        prompt += f" Hint from user: {body.hint}"

    fallback = {
        "items": [{
            "name": "Mixed meal (estimated)", "portion": "1 plate", "grams": 350,
            "calories": 450, "protein_g": 18, "carbs_g": 55, "fat_g": 14, "fiber_g": 5, "confidence": 0.3
        }],
        "total_calories": 450,
        "note": "Estimated. Please review and edit.",
        "source": "fallback",
    }

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"scan-{user['id']}-{make_id()[:8]}",
            system_message=system,
        ).with_model("openai", "gpt-4o-mini")

        file_contents = []
        try:
            from emergentintegrations.llm.chat import ImageContent as _IC
            file_contents = [_IC(image_base64=img_b64)]
        except Exception:
            try:
                from emergentintegrations.llm.chat import FileContentWithMimeType as _FC
                raw = base64.b64decode(img_b64)
                file_contents = [_FC(mime_type="image/jpeg", content=raw)]
            except Exception:
                pass

        if file_contents:
            resp = await chat.send_message(UserMessage(text=prompt, file_contents=file_contents))
        else:
            # No vision content class available; fall back to text-only guess
            resp = await chat.send_message(UserMessage(text=prompt + " (No image available; give generic Indian plate estimate.)"))
        text = resp if isinstance(resp, str) else str(resp)
        text = text.strip()
        if text.startswith("```"):
            text = text.strip("`")
            if text.startswith("json"): text = text[4:]
        parsed = json.loads(text)
        parsed["source"] = "llm"
        return parsed
    except Exception as e:
        log.warning(f"Food scan fallback: {e}")
        return fallback

# ---------------- Premium (mocked) ----------------
@api.get("/premium/status")
async def premium_status(user: dict = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    premium = user.get("premium", False)
    trial_ends = user.get("trial_ends")
    trialing = False
    if trial_ends:
        try:
            te = datetime.fromisoformat(trial_ends)
            if te.tzinfo is None:
                te = te.replace(tzinfo=timezone.utc)
            trialing = te > now
        except Exception:
            pass
    return {
        "premium": premium or trialing,
        "is_trial": trialing and not premium,
        "trial_ends": trial_ends,
        "plan": "Coach+" if (premium or trialing) else "Free",
    }

@api.post("/premium/start-trial")
async def start_trial(user: dict = Depends(get_current_user)):
    if user.get("trial_started"):
        raise HTTPException(400, "Trial already used")
    ends = (datetime.now(timezone.utc) + timedelta(days=14)).isoformat()
    await db.users.update_one({"id": user["id"]}, {"$set": {
        "trial_started": now_iso(), "trial_ends": ends
    }})
    return {"ok": True, "trial_ends": ends}

@api.post("/premium/upgrade")
async def upgrade(user: dict = Depends(get_current_user)):
    # MOCKED payment. In production connect Stripe here.
    await db.users.update_one({"id": user["id"]}, {"$set": {
        "premium": True, "premium_started": now_iso()
    }})
    return {"ok": True, "premium": True, "note": "MOCKED upgrade - integrate Stripe for real payment"}

@api.post("/premium/cancel")
async def cancel(user: dict = Depends(get_current_user)):
    await db.users.update_one({"id": user["id"]}, {"$set": {"premium": False}})
    return {"ok": True}

# ---------------- Social ----------------
def _gen_invite_code():
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=6))

@api.get("/social/me")
async def social_me(user: dict = Depends(get_current_user)):
    code = user.get("invite_code")
    if not code:
        # generate unique
        for _ in range(10):
            code = _gen_invite_code()
            if not await db.users.find_one({"invite_code": code}):
                break
        await db.users.update_one({"id": user["id"]}, {"$set": {"invite_code": code}})
    friends_ids = user.get("friends", [])
    return {"invite_code": code, "friends_count": len(friends_ids)}

@api.post("/social/join")
async def social_join(body: dict, user: dict = Depends(get_current_user)):
    code = (body.get("code") or "").strip().upper()
    if not code:
        raise HTTPException(400, "code required")
    if code == user.get("invite_code"):
        raise HTTPException(400, "You can't add yourself")
    friend = await db.users.find_one({"invite_code": code}, {"_id": 0})
    if not friend:
        raise HTTPException(404, "No user with that code")
    my_friends = set(user.get("friends", []))
    if friend["id"] in my_friends:
        return {"ok": True, "already": True, "friend": {"id": friend["id"], "name": friend["name"]}}
    my_friends.add(friend["id"])
    await db.users.update_one({"id": user["id"]}, {"$set": {"friends": list(my_friends)}})
    their_friends = set(friend.get("friends", []))
    their_friends.add(user["id"])
    await db.users.update_one({"id": friend["id"]}, {"$set": {"friends": list(their_friends)}})
    return {"ok": True, "friend": {"id": friend["id"], "name": friend["name"]}}

async def _weekly_xp(user_id: str) -> int:
    since = (date.today() - timedelta(days=6)).isoformat()
    workouts = await db.logs_workouts.count_documents({"user_id": user_id, "date": {"$gte": since}})
    meals = await db.logs_meals.count_documents({"user_id": user_id, "date": {"$gte": since}})
    sleep = await db.logs_sleep.count_documents({"user_id": user_id, "date": {"$gte": since}})
    rec = await db.logs_recovery.count_documents({"user_id": user_id, "date": {"$gte": since}})
    return workouts * 20 + meals * 5 + sleep * 5 + rec * 5

@api.get("/social/leaderboard")
async def leaderboard(user: dict = Depends(get_current_user)):
    ids = list(set(user.get("friends", []) + [user["id"]]))
    rows = []
    for uid in ids:
        u = await db.users.find_one({"id": uid}, {"_id": 0, "password_hash": 0})
        if not u:
            continue
        xp = await _weekly_xp(uid)
        rows.append({
            "id": uid, "name": u.get("name"),
            "weekly_xp": xp,
            "streak": u.get("streak", 0),
            "is_me": uid == user["id"],
        })
    rows.sort(key=lambda r: r["weekly_xp"], reverse=True)
    return {"items": rows}

# ---------------- Badges ----------------
async def _compute_badges(user: dict) -> List[dict]:
    uid = user["id"]
    badges = []
    workouts = await db.logs_workouts.count_documents({"user_id": uid})
    meals = await db.logs_meals.count_documents({"user_id": uid})
    sleep = await db.logs_sleep.count_documents({"user_id": uid})
    streak = user.get("streak", 0)
    xp = user.get("xp", 0)

    defs = [
        {"id": "first_workout", "name": "First Rep", "desc": "Log your first workout", "emoji": "🏃", "have": workouts >= 1, "progress": min(1, workouts)},
        {"id": "ten_workouts", "name": "Ten Strong", "desc": "10 workouts logged", "emoji": "💪", "have": workouts >= 10, "progress": min(workouts / 10, 1)},
        {"id": "fifty_meals", "name": "Mindful Eater", "desc": "50 meals logged", "emoji": "🥗", "have": meals >= 50, "progress": min(meals / 50, 1)},
        {"id": "streak_3", "name": "On Track", "desc": "3-day streak", "emoji": "⚡", "have": streak >= 3, "progress": min(streak / 3, 1)},
        {"id": "streak_7", "name": "Week Warrior", "desc": "7-day streak", "emoji": "🔥", "have": streak >= 7, "progress": min(streak / 7, 1)},
        {"id": "streak_30", "name": "Consistency Coach", "desc": "30-day streak", "emoji": "🏆", "have": streak >= 30, "progress": min(streak / 30, 1)},
        {"id": "sleep_7", "name": "Rest Well", "desc": "Log sleep 7 nights", "emoji": "🌙", "have": sleep >= 7, "progress": min(sleep / 7, 1)},
        {"id": "xp_500", "name": "Level Up", "desc": "Earn 500 XP", "emoji": "💎", "have": xp >= 500, "progress": min(xp / 500, 1)},
    ]
    return defs

@api.get("/badges")
async def get_badges(user: dict = Depends(get_current_user)):
    b = await _compute_badges(user)
    return {"items": b, "earned": sum(1 for x in b if x["have"]), "total": len(b)}

# ---------------- Analytics ----------------
@api.get("/analytics/summary")
async def analytics_summary(days: int = 30, user: dict = Depends(get_current_user)):
    uid = user["id"]
    since = (date.today() - timedelta(days=days-1)).isoformat()

    # weight
    weight = await db.logs_weight.find({"user_id": uid, "date": {"$gte": since}}, {"_id": 0}).sort("logged_at", 1).to_list(200)

    # workouts per week (last 8 weeks)
    weeks_ago_8 = (date.today() - timedelta(days=55)).isoformat()
    all_w = await db.logs_workouts.find({"user_id": uid, "date": {"$gte": weeks_ago_8}}, {"_id": 0}).to_list(500)
    weekly = defaultdict(int)
    for w in all_w:
        try:
            d = date.fromisoformat(w["date"])
            key = (d - timedelta(days=d.weekday())).isoformat()  # week start (Mon)
            weekly[key] += 1
        except Exception: pass
    # ensure 8 buckets
    today = date.today()
    week_starts = []
    ws = today - timedelta(days=today.weekday())
    for i in range(8):
        d = (ws - timedelta(days=7*(7-i))).isoformat()
        week_starts.append(d)
    weekly_series = [{"week": w, "workouts": weekly.get(w, 0)} for w in week_starts]

    # recovery trend (avg per day from recovery logs+sleep logs) - simpler: score by day using recovery log's energy-soreness-stress
    rec_logs = await db.logs_recovery.find({"user_id": uid, "date": {"$gte": since}}, {"_id": 0}).sort("logged_at", 1).to_list(500)
    rec_by_day = {}
    for r in rec_logs:
        score = 60 + (r.get("energy",3)-3)*8 - (r.get("soreness",3)-3)*6 - (r.get("stress",3)-3)*4
        rec_by_day[r["date"]] = max(20, min(99, score + 15))

    # macros last 14 days avg
    macros_since = (date.today() - timedelta(days=13)).isoformat()
    meals = await db.logs_meals.find({"user_id": uid, "date": {"$gte": macros_since}}, {"_id": 0}).to_list(1000)
    daily_macros = defaultdict(lambda: {"calories":0,"protein_g":0,"carbs_g":0,"fat_g":0,"count":0})
    for m in meals:
        d = m["date"]
        daily_macros[d]["calories"] += m.get("calories",0) or 0
        daily_macros[d]["protein_g"] += m.get("protein_g",0) or 0
        daily_macros[d]["carbs_g"] += m.get("carbs_g",0) or 0
        daily_macros[d]["fat_g"] += m.get("fat_g",0) or 0
        daily_macros[d]["count"] += 1
    macros_series = [{"date": d, **v} for d, v in sorted(daily_macros.items())]
    avg = {"calories":0,"protein_g":0,"carbs_g":0,"fat_g":0}
    if macros_series:
        for k in avg:
            avg[k] = round(sum(x[k] for x in macros_series) / len(macros_series), 1)

    targets = compute_targets(user)
    return {
        "weight_trend": weight,
        "weekly_workouts": weekly_series,
        "recovery_trend": [{"date": d, "score": s} for d, s in sorted(rec_by_day.items())],
        "macros_daily": macros_series,
        "macros_avg": avg,
        "targets": targets,
        "totals": {
            "workouts": await db.logs_workouts.count_documents({"user_id": uid}),
            "meals": await db.logs_meals.count_documents({"user_id": uid}),
            "sleep_logs": await db.logs_sleep.count_documents({"user_id": uid}),
        },
    }

# ---------------- Real Stripe Payments (Flow B: BYOK) ----------------
STRIPE_API_KEY = os.environ.get("STRIPE_API_KEY", "sk_test_emergent")

# Server-side price catalog. Frontend sends only package_id.
PACKAGES = {
    "coach_monthly": {"amount": 299.0, "currency": "inr", "name": "Coach+ Monthly", "interval": "month"},
    "coach_yearly":  {"amount": 2499.0, "currency": "inr", "name": "Coach+ Yearly",  "interval": "year"},
}

class CheckoutIn(BaseModel):
    package_id: str
    origin_url: str

def _stripe_client(request):
    host_url = str(request.base_url)
    if not host_url.endswith("/"):
        host_url += "/"
    return StripeCheckout(
        api_key=STRIPE_API_KEY,
        webhook_url=f"{host_url}api/webhook/stripe",
    )

@api.post("/payments/checkout")
async def create_checkout(body: CheckoutIn, request: Request, user: dict = Depends(get_current_user)):
    if body.package_id not in PACKAGES:
        raise HTTPException(400, "Invalid package")
    pkg = PACKAGES[body.package_id]
    sc = _stripe_client(request)
    success = f"{body.origin_url}/payment/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel = f"{body.origin_url}/payment/cancel"
    try:
        req = CheckoutSessionRequest(
            amount=pkg["amount"], currency=pkg["currency"],
            success_url=success, cancel_url=cancel,
            metadata={"user_id": str(user["id"]), "package_id": body.package_id, "email": user.get("email", "")},
        )
        session = await sc.create_checkout_session(req)
    except Exception as e:
        log.exception("checkout create failed")
        raise HTTPException(500, f"Stripe error: {str(e)[:200]}")
    await db.payment_transactions.insert_one({
        "session_id": session.session_id, "user_id": user["id"],
        "package_id": body.package_id, "amount": pkg["amount"], "currency": pkg["currency"],
        "status": "initiated", "payment_status": "pending",
        "created_at": now_iso(), "updated_at": now_iso(),
    })
    return {"checkout_url": session.url, "session_id": session.session_id}

async def _grant_premium(user_id: str, package_id: Optional[str]):
    interval = None
    if package_id and package_id in PACKAGES:
        interval = PACKAGES[package_id]["interval"]
    ends = (datetime.now(timezone.utc) + timedelta(days=365 if interval == "year" else 31)).isoformat()
    await db.users.update_one({"id": user_id}, {"$set": {
        "premium": True, "premium_started": now_iso(),
        "premium_package": package_id, "premium_expires": ends,
    }})

@api.get("/payments/status/{session_id}")
async def payment_status_check(session_id: str, request: Request):
    tx = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not tx:
        raise HTTPException(404, "Not found")
    if tx.get("payment_status") != "paid":
        try:
            sc = _stripe_client(request)
            st = await sc.get_checkout_status(session_id)
            if st.payment_status == "paid" or (getattr(st, "status", "") == "complete"):
                res = await db.payment_transactions.update_one(
                    {"session_id": session_id, "payment_status": {"$ne": "paid"}},
                    {"$set": {"status": "completed", "payment_status": "paid",
                              "amount_total": getattr(st, "amount_total", None),
                              "updated_at": now_iso()}},
                )
                if res.modified_count > 0:
                    await _grant_premium(tx["user_id"], tx.get("package_id"))
                tx = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
        except Exception as e:
            log.warning(f"status poll error: {e}")
    return {"session_id": tx["session_id"], "status": tx["status"], "payment_status": tx["payment_status"], "package_id": tx.get("package_id")}

@api.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    body = await request.body()
    sig = request.headers.get("Stripe-Signature") or request.headers.get("stripe-signature", "")
    try:
        sc = _stripe_client(request)
        resp = await sc.handle_webhook(body, sig)
    except Exception as e:
        log.warning(f"webhook err: {e}")
        raise HTTPException(400, "Invalid webhook")
    if getattr(resp, "payment_status", None) == "paid":
        session_id = getattr(resp, "session_id", None)
        if session_id:
            tx = await db.payment_transactions.find_one({"session_id": session_id})
            if tx and tx.get("payment_status") != "paid":
                res = await db.payment_transactions.update_one(
                    {"session_id": session_id, "payment_status": {"$ne": "paid"}},
                    {"$set": {"status": "completed", "payment_status": "paid", "updated_at": now_iso()}},
                )
                if res.modified_count > 0:
                    md = getattr(resp, "metadata", None) or {}
                    uid = md.get("user_id") or tx.get("user_id")
                    if uid:
                        await _grant_premium(uid, tx.get("package_id"))
    return {"status": "ok"}

@api.get("/payments/packages")
async def list_packages():
    return {"items": [{"id": k, **v} for k, v in PACKAGES.items()]}

# ---------------- Health ----------------
@api.get("/")
async def root():
    return {"app": "TRENOFIT.AI", "status": "ok"}

app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown():
    client.close()
