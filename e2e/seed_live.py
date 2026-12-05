"""Dev-only seed for the live Playwright run of the customer/rider app.

Run against a throwaway SQLite DB, never production:
  SQLITE_PATH=/tmp/rydnow-app-live.sqlite3 python manage.py shell < ../rydnow-app/e2e/seed_live.py

Creates customer +233201111111 (with a saved place) and rider +233202222222 who is verified,
approved for okada, funded with an aged GHS 150 deposit, has payout PIN 147258 and a MoMo
payout account, and is offline (the test puts them online through the app)."""
from decimal import Decimal

from django.contrib.auth import get_user_model

from api.models import PromoCode, RiderAvailability, RiderProfile
from api.safety.models import EmergencyContact, SavedLandmark
from api.tests.test_bookings import put_rider_online
from api.tests.test_payments import fund_rider, make_users, prepare_payout_wallet

User = get_user_model()
if not User.objects.filter(username="+233202222222").exists():
    customer, rider_user, profile, wallet, staff, staff2 = make_users()
    put_rider_online(profile, fund=False)
    fund_rider(wallet, Decimal("150.00"), ref="SRC-APP-E2E", age_hours=72)
    prepare_payout_wallet(wallet)
    RiderProfile.objects.filter(pk=profile.pk).update(
        is_online=False,
        motorbike_model="Haojue 125",
        motorbike_plate_number="M-24-GR 4821",
        motorbike_color="Blue",
        emergency_contact_name="Efua Rider",
        emergency_contact_phone="+233209999999",
        emergency_contact_relationship="Sister",
    )
    RiderAvailability.objects.filter(user=profile.user).update(is_online=False)
    SavedLandmark.objects.create(user=customer, name="Accra Mall", address="Accra Mall, Spintex Road", landmark="Main gate", lat=5.6225, lng=-0.173)
    EmergencyContact.objects.create(user=customer, name="Kwame Mensah", phone="+233208888888", relationship="Brother", is_primary=True)
if not PromoCode.objects.filter(code="RYDE15").exists():
    PromoCode.create_percentage_code("RYDE15", 15, is_public=True, name="15% off rides this week")
print("seeded app e2e users:", User.objects.filter(username__in=["+233201111111", "+233202222222"]).count())
