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
        
        # ===== PHASE 2 TESTS =====
        self.log("=" * 60, "info")
        self.log("PHASE 2 FEATURES TESTS", "info")
        self.log("=" * 60, "info")
        
        # 23. Test photo food scan (vision API)
        self.log("Testing photo food scan (may take 5-10 seconds)...", "info")
        # Create a minimal 1x1 pixel JPEG base64 (valid image but will return empty/fallback)
        tiny_jpeg_b64 = "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwAA8A/9k="
        scan_data = {
            "image_base64": tiny_jpeg_b64,
            "hint": "test image"
        }
        success, resp = self.test("Photo food scan", "POST", "vision/food-scan", 200, data=scan_data)
        if success:
            items = resp.get("items", [])
            total_cal = resp.get("total_calories", 0)
            source = resp.get("source", "unknown")
            self.log(f"Scan result: {len(items)} items, {total_cal} kcal, source={source}", "info")
        
        # 24. Test social/me (invite code generation)
        success, resp = self.test("Get social/me (invite code)", "GET", "social/me", 200)
        if success:
            invite_code = resp.get("invite_code", "")
            friends_count = resp.get("friends_count", 0)
            self.log(f"Invite code: {invite_code}, friends: {friends_count}", "info")
            if len(invite_code) == 6:
                self.log("✓ Invite code is 6 characters", "pass")
            else:
                self.log("⚠️ Invite code should be 6 characters", "warn")
        
        # 25. Test social/join with invalid code (should 404)
        self.test("Join with invalid code (expect 404)", "POST", "social/join", 404, data={"code": "XXXXXX"})
        
        # 26. Test social/join with own code (should 400)
        if success and invite_code:
            self.test("Join with own code (expect 400)", "POST", "social/join", 400, data={"code": invite_code})
        
        # 27. Test social/leaderboard
        success, resp = self.test("Get leaderboard", "GET", "social/leaderboard", 200)
        if success:
            items = resp.get("items", [])
            self.log(f"Leaderboard: {len(items)} users", "info")
            # Check if current user is in leaderboard with is_me flag
            has_me = any(u.get("is_me") for u in items)
            if has_me:
                self.log("✓ Current user in leaderboard with is_me=true", "pass")
        
        # 28. Test badges
        success, resp = self.test("Get badges", "GET", "badges", 200)
        if success:
            items = resp.get("items", [])
            earned = resp.get("earned", 0)
            total = resp.get("total", 0)
            self.log(f"Badges: {earned}/{total} earned, {len(items)} total items", "info")
            if len(items) == 8:
                self.log("✓ All 8 badges present", "pass")
            else:
                self.log(f"⚠️ Expected 8 badges, got {len(items)}", "warn")
            # Check badge structure
            if items:
                b = items[0]
                if all(k in b for k in ["id", "name", "desc", "emoji", "have", "progress"]):
                    self.log("✓ Badge structure correct", "pass")
        
        # 29. Test premium/status
        success, resp = self.test("Get premium status", "GET", "premium/status", 200)
        if success:
            premium = resp.get("premium", False)
            is_trial = resp.get("is_trial", False)
            plan = resp.get("plan", "")
            self.log(f"Premium status: premium={premium}, trial={is_trial}, plan={plan}", "info")
        
        # 30. Test premium/start-trial
        success, resp = self.test("Start premium trial", "POST", "premium/start-trial", 200)
        if success:
            trial_ends = resp.get("trial_ends", "")
            self.log(f"Trial started, ends: {trial_ends}", "info")
        
        # 31. Test premium/start-trial again (should 400 - already used)
        self.test("Start trial again (expect 400)", "POST", "premium/start-trial", 400)
        
        # 32. Test premium/upgrade (MOCKED)
        success, resp = self.test("Upgrade to premium (MOCKED)", "POST", "premium/upgrade", 200)
        if success:
            note = resp.get("note", "")
            if "MOCKED" in note:
                self.log("✓ Upgrade note contains 'MOCKED'", "pass")
            else:
                self.log("⚠️ Expected 'MOCKED' in upgrade response note", "warn")
        
        # 33. Test premium/status after upgrade
        success, resp = self.test("Get premium status after upgrade", "GET", "premium/status", 200)
        if success:
            premium = resp.get("premium", False)
            plan = resp.get("plan", "")
            if premium and plan == "Coach+":
                self.log("✓ Premium status updated correctly", "pass")
        
        # 34. Test analytics/summary
        self.log("Testing analytics summary...", "info")
        success, resp = self.test("Get analytics summary", "GET", "analytics/summary?days=30", 200)
        if success:
            weight_trend = resp.get("weight_trend", [])
            weekly_workouts = resp.get("weekly_workouts", [])
            recovery_trend = resp.get("recovery_trend", [])
            macros_daily = resp.get("macros_daily", [])
            macros_avg = resp.get("macros_avg", {})
            targets = resp.get("targets", {})
            totals = resp.get("totals", {})
            
            self.log(f"Analytics: weight_trend={len(weight_trend)} points, weekly_workouts={len(weekly_workouts)} weeks", "info")
            self.log(f"  recovery_trend={len(recovery_trend)} points, macros_daily={len(macros_daily)} days", "info")
            
            # Check weekly_workouts has 8 buckets
            if len(weekly_workouts) == 8:
                self.log("✓ Weekly workouts has 8 buckets", "pass")
            else:
                self.log(f"⚠️ Expected 8 weekly workout buckets, got {len(weekly_workouts)}", "warn")
            
            # Check structure
            if targets and "calories" in targets and "protein_g" in targets:
                self.log("✓ Targets structure correct", "pass")
            if totals and "workouts" in totals and "meals" in totals:
                self.log("✓ Totals structure correct", "pass")
        
        # 35. Test log weight (for analytics)
        weight_data = {"weight_kg": 76.5}
        self.test("Log weight", "POST", "logs/weight", 200, data=weight_data)
        
        # 36. Test get weight logs
        self.test("Get weight logs", "GET", "logs/weight?days=90", 200)
        
        # ===== PHASE 3 TESTS: REAL STRIPE PAYMENTS =====
        self.log("=" * 60, "info")
        self.log("PHASE 3: REAL STRIPE PAYMENTS TESTS", "info")
        self.log("=" * 60, "info")
        
        # 37. Test GET /api/payments/packages
        success, resp = self.test("Get payment packages", "GET", "payments/packages", 200)
        if success:
            items = resp.get("items", [])
            self.log(f"Payment packages: {len(items)} packages", "info")
            if len(items) == 2:
                self.log("✓ Both packages present (monthly + yearly)", "pass")
                # Check monthly package
                monthly = next((p for p in items if p.get("id") == "coach_monthly"), None)
                if monthly:
                    if monthly.get("amount") == 299.0 and monthly.get("currency") == "inr" and monthly.get("interval") == "month":
                        self.log("✓ Monthly package correct (₹299 INR, month)", "pass")
                    else:
                        self.log(f"⚠️ Monthly package incorrect: {monthly}", "warn")
                # Check yearly package
                yearly = next((p for p in items if p.get("id") == "coach_yearly"), None)
                if yearly:
                    if yearly.get("amount") == 2499.0 and yearly.get("currency") == "inr" and yearly.get("interval") == "year":
                        self.log("✓ Yearly package correct (₹2,499 INR, year)", "pass")
                    else:
                        self.log(f"⚠️ Yearly package incorrect: {yearly}", "warn")
            else:
                self.log(f"⚠️ Expected 2 packages, got {len(items)}", "warn")
        
        # 38. Test POST /api/payments/checkout with coach_monthly
        checkout_data_monthly = {
            "package_id": "coach_monthly",
            "origin_url": "https://nudge-train.preview.emergentagent.com"
        }
        success, resp = self.test("Create checkout session (monthly)", "POST", "payments/checkout", 200, data=checkout_data_monthly)
        monthly_session_id = None
        if success:
            checkout_url = resp.get("checkout_url", "")
            session_id = resp.get("session_id", "")
            monthly_session_id = session_id
            if checkout_url.startswith("https://checkout.stripe.com"):
                self.log("✓ Checkout URL is valid Stripe URL", "pass")
            else:
                self.log(f"⚠️ Checkout URL doesn't look like Stripe: {checkout_url[:50]}", "warn")
            if session_id:
                self.log(f"✓ Session ID returned: {session_id[:20]}...", "pass")
        
        # 39. Test POST /api/payments/checkout with coach_yearly
        checkout_data_yearly = {
            "package_id": "coach_yearly",
            "origin_url": "https://nudge-train.preview.emergentagent.com"
        }
        success, resp = self.test("Create checkout session (yearly)", "POST", "payments/checkout", 200, data=checkout_data_yearly)
        yearly_session_id = None
        if success:
            checkout_url = resp.get("checkout_url", "")
            session_id = resp.get("session_id", "")
            yearly_session_id = session_id
            if checkout_url.startswith("https://checkout.stripe.com"):
                self.log("✓ Checkout URL is valid Stripe URL", "pass")
            if session_id:
                self.log(f"✓ Session ID returned: {session_id[:20]}...", "pass")
        
        # 40. Test POST /api/payments/checkout with invalid package_id
        checkout_data_invalid = {
            "package_id": "invalid_package",
            "origin_url": "https://nudge-train.preview.emergentagent.com"
        }
        self.test("Create checkout with invalid package (expect 400)", "POST", "payments/checkout", 400, data=checkout_data_invalid)
        
        # 41. Test POST /api/payments/checkout without auth (expect 401)
        # Save current token and clear it
        saved_token = self.token
        self.token = None
        self.test("Create checkout without auth (expect 401)", "POST", "payments/checkout", 401, data=checkout_data_monthly)
        self.token = saved_token
        
        # 42. Test GET /api/payments/status/{unknown_session_id} (expect 404)
        self.test("Get payment status with unknown session (expect 404)", "GET", "payments/status/cs_test_unknown123", 404)
        
        # 43. Test GET /api/payments/status/{valid_session_id} - should return pending
        if monthly_session_id:
            success, resp = self.test("Get payment status (pending)", "GET", f"payments/status/{monthly_session_id}", 200)
            if success:
                payment_status = resp.get("payment_status", "")
                status = resp.get("status", "")
                if payment_status == "pending" and status == "initiated":
                    self.log("✓ Payment status is pending (as expected, no real payment made)", "pass")
                else:
                    self.log(f"Payment status: {payment_status}, status: {status}", "info")
        
        # 44. Test POST /api/webhook/stripe with invalid signature (expect 400)
        webhook_data = {"type": "checkout.session.completed", "data": {}}
        self.test("Webhook with invalid signature (expect 400)", "POST", "webhook/stripe", 400, 
                 data=webhook_data, headers={"Stripe-Signature": "invalid_signature"})
        
        # ===== REGRESSION TESTS =====
        self.log("=" * 60, "info")
        self.log("REGRESSION TESTS (existing endpoints)", "info")
        self.log("=" * 60, "info")
        
        # 45. Regression: GET /api/metrics/today
        self.test("REGRESSION: Get today's metrics", "GET", "metrics/today", 200)
        
        # 46. Regression: POST /api/ai/daily-decision
        self.log("REGRESSION: Testing AI Daily Decision...", "info")
        self.test("REGRESSION: AI Daily Decision", "POST", "ai/daily-decision", 200)
        
        # 47. Regression: POST /api/ai/chat
        self.log("REGRESSION: Testing AI Coach chat...", "info")
        chat_regression = {"message": "Quick check - am I on track?"}
        self.test("REGRESSION: AI Coach chat", "POST", "ai/chat", 200, data=chat_regression)
        
        # 48. Regression: POST /api/vision/food-scan
        self.log("REGRESSION: Testing photo food scan...", "info")
        tiny_jpeg = "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwAA8A/9k="
        scan_regression = {"image_base64": tiny_jpeg, "hint": "regression test"}
        self.test("REGRESSION: Photo food scan", "POST", "vision/food-scan", 200, data=scan_regression)
        
        # 49. Regression: GET /api/social/leaderboard
        self.test("REGRESSION: Get leaderboard", "GET", "social/leaderboard", 200)
        
        # 50. Regression: GET /api/badges
        self.test("REGRESSION: Get badges", "GET", "badges", 200)
        
        # 51. Regression: GET /api/analytics/summary
        self.test("REGRESSION: Get analytics summary", "GET", "analytics/summary?days=30", 200)
        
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
