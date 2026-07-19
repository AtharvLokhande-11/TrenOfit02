"""
TRENOFIT.AI Backend API Tests
Tests all major endpoints: auth, profile, logging, AI features
"""
import requests
import sys
import time
from datetime import datetime

BASE_URL = "https://nudge-train.preview.emergentagent.com/api"

class TrenofitAPITester:
    def __init__(self):
        self.token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_email = f"test_{int(time.time())}@example.com"
        self.test_password = "TestPass123!"
        
    def log(self, msg, status="info"):
        prefix = {"info": "ℹ️", "pass": "✅", "fail": "❌", "warn": "⚠️"}
        print(f"{prefix.get(status, 'ℹ️')} {msg}")
    
    def test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{BASE_URL}/{endpoint}"
        h = {"Content-Type": "application/json"}
        if self.token:
            h["Authorization"] = f"Bearer {self.token}"
        if headers:
            h.update(headers)
        
        self.tests_run += 1
        self.log(f"Testing {name}...", "info")
        
        try:
            if method == "GET":
                resp = requests.get(url, headers=h, timeout=15)
            elif method == "POST":
                resp = requests.post(url, json=data, headers=h, timeout=15)
            elif method == "PUT":
                resp = requests.put(url, json=data, headers=h, timeout=15)
            elif method == "DELETE":
                resp = requests.delete(url, headers=h, timeout=15)
            else:
                self.log(f"Unknown method {method}", "fail")
                return False, {}
            
            success = resp.status_code == expected_status
            if success:
                self.tests_passed += 1
                self.log(f"PASS - {name} (status {resp.status_code})", "pass")
            else:
                self.log(f"FAIL - {name} - Expected {expected_status}, got {resp.status_code}", "fail")
                if resp.text:
                    self.log(f"Response: {resp.text[:200]}", "warn")
            
            try:
                return success, resp.json() if resp.text else {}
            except:
                return success, {}
        
        except Exception as e:
            self.log(f"FAIL - {name} - Error: {str(e)}", "fail")
            return False, {}
    
    def run_all_tests(self):
        self.log("=" * 60, "info")
        self.log("TRENOFIT.AI Backend API Tests", "info")
        self.log(f"Test email: {self.test_email}", "info")
        self.log("=" * 60, "info")
        
        # 1. Test signup
        success, resp = self.test(
            "Signup",
            "POST",
            "auth/signup",
            200,
            data={"email": self.test_email, "password": self.test_password, "name": "Test User"}
        )
        if not success:
            self.log("Signup failed - stopping tests", "fail")
            return False
        
        self.token = resp.get("token")
        self.user_id = resp.get("user", {}).get("id")
        if not self.token:
            self.log("No token received from signup", "fail")
            return False
        
        # 2. Test login
        success, resp = self.test(
            "Login",
            "POST",
            "auth/login",
            200,
            data={"email": self.test_email, "password": self.test_password}
        )
        if success:
            self.token = resp.get("token")
        
        # 3. Test /auth/me
        self.test("Get current user", "GET", "auth/me", 200)
        
        # 4. Test profile update (onboarding)
        profile_data = {
            "name": "Test User",
            "dob": "1995-01-15",
            "gender": "male",
            "height_cm": 175,
            "weight_kg": 75,
            "goal": "muscle_gain",
            "experience": "intermediate",
            "equipment": "gym",
            "days_per_week": 4,
            "session_minutes": 60,
            "injuries": [],
            "dietary_pattern": "vegetarian",
            "allergies": [],
            "sleep_target_hours": 8,
            "stress_baseline": 3,
            "units": "metric",
            "country": "India",
            "consent_medical": True,
            "onboarded": True
        }
        self.test("Update profile (onboarding)", "PUT", "profile", 200, data=profile_data)
        
        # 5. Test food search
        success, resp = self.test("Search foods - dal", "GET", "foods/search?q=dal&limit=10", 200)
        if success and resp.get("items"):
            self.log(f"Found {len(resp['items'])} foods", "info")
        
        success, resp = self.test("Search foods - roti", "GET", "foods/search?q=roti&limit=10", 200)
        success, resp = self.test("Search foods - paneer", "GET", "foods/search?q=paneer&limit=10", 200)
        
        # 6. Test exercises list
        success, resp = self.test("List exercises", "GET", "exercises", 200)
        if success and resp.get("items"):
            self.log(f"Found {len(resp['items'])} exercises", "info")
        
        # 7. Test log meal
        meal_data = {
            "name": "Dal (yellow, cooked)",
            "calories": 180,
            "protein_g": 12,
            "carbs_g": 25,
            "fat_g": 3,
            "fiber_g": 6,
            "portion": "1 katori (150g)",
            "meal_type": "lunch"
        }
        success, resp = self.test("Log meal", "POST", "logs/meal", 200, data=meal_data)
        meal_id = resp.get("id") if success else None
        
        # 8. Test get meals
        self.test("Get today's meals", "GET", "logs/meal?days=1", 200)
        
        # 9. Test delete meal
        if meal_id:
            self.test("Delete meal", "DELETE", f"logs/meal/{meal_id}", 200)
        
        # 10. Test log water
        self.test("Log water +250ml", "POST", "logs/water", 200, data={"ml": 250})
        self.test("Log water +500ml", "POST", "logs/water", 200, data={"ml": 500})
        
        # 11. Test get water
        self.test("Get today's water", "GET", "logs/water", 200)
        
        # 12. Test log workout
        workout_data = {
            "session_name": "Upper Body",
            "exercises": [
                {
                    "name": "Bench Press",
                    "sets": [
                        {"reps": 10, "weight_kg": 60, "rpe": 7},
                        {"reps": 8, "weight_kg": 65, "rpe": 8}
                    ],
                    "notes": "Felt strong"
                }
            ],
            "duration_min": 45,
            "perceived_effort": 7,
            "notes": "Good session"
        }
        self.test("Log workout", "POST", "logs/workout", 200, data=workout_data)
        
        # 13. Test get workouts
        self.test("Get workouts", "GET", "logs/workout?days=14", 200)
        
        # 14. Test log sleep
        sleep_data = {
            "bedtime": "23:00",
            "waketime": "07:00",
            "hours": 8,
            "quality": 4,
            "notes": "Slept well"
        }
        self.test("Log sleep", "POST", "logs/sleep", 200, data=sleep_data)
        
        # 15. Test get sleep
        self.test("Get sleep logs", "GET", "logs/sleep?days=14", 200)
        
        # 16. Test log recovery
        recovery_data = {
            "soreness": 2,
            "energy": 4,
            "stress": 2,
            "pain_areas": [],
            "notes": "Feeling good"
        }
        self.test("Log recovery", "POST", "logs/recovery", 200, data=recovery_data)
        
        # 17. Test get recovery
        self.test("Get recovery logs", "GET", "logs/recovery?days=14", 200)
        
        # 18. Test metrics/today
        self.test("Get today's metrics", "GET", "metrics/today", 200)
        
        # 19. Test AI daily decision (may take 3-8 seconds)
        self.log("Testing AI Daily Decision (may take 3-8 seconds)...", "info")
        success, resp = self.test("AI Daily Decision", "POST", "ai/daily-decision", 200)
        if success:
            mode = resp.get("mode", "unknown")
            headline = resp.get("headline", "")
            self.log(f"AI Decision: mode={mode}, headline={headline[:50]}", "info")
            
            # Check for India-focused nutrition
            nutrition = resp.get("nutrition_focus", "")
            if any(word in nutrition.lower() for word in ["dal", "roti", "paneer", "sabzi", "katori"]):
                self.log("✓ India-focused nutrition detected", "pass")
            else:
                self.log("⚠️ India-focused nutrition not clearly present", "warn")
        
        # 20. Test AI Coach chat (may take 3-8 seconds)
        self.log("Testing AI Coach chat (may take 3-8 seconds)...", "info")
        chat_data = {
            "message": "What should I eat for breakfast today?"
        }
        success, resp = self.test("AI Coach chat", "POST", "ai/chat", 200, data=chat_data)
        if success:
            reply = resp.get("reply", "")
            thread_id = resp.get("thread_id")
            self.log(f"AI Reply: {reply[:80]}...", "info")
            
            # Test follow-up message
            if thread_id:
                chat_data2 = {
                    "message": "Thanks! What about protein?",
                    "thread_id": thread_id
                }
                self.test("AI Coach follow-up", "POST", "ai/chat", 200, data=chat_data2)
        
        # 21. Test list threads
        self.test("List chat threads", "GET", "ai/threads", 200)
        
        # 22. Test health endpoint
        self.test("Health check", "GET", "", 200)
        
        return True
    
    def print_summary(self):
        self.log("=" * 60, "info")
        self.log(f"Tests completed: {self.tests_passed}/{self.tests_run} passed", "info")
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        self.log(f"Success rate: {success_rate:.1f}%", "info")
        self.log("=" * 60, "info")
        return self.tests_passed == self.tests_run

def main():
    tester = TrenofitAPITester()
    try:
        tester.run_all_tests()
    except KeyboardInterrupt:
        print("\n\nTests interrupted by user")
    except Exception as e:
        print(f"\n\n❌ Fatal error: {e}")
        import traceback
        traceback.print_exc()
    
    all_passed = tester.print_summary()
    return 0 if all_passed else 1

if __name__ == "__main__":
    sys.exit(main())
