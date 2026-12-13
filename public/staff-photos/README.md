# Optional staff photographs

Put **licensed** passport-style photos here, then re-seed (`php artisan migrate:fresh --seed`):

- `male/*.jpg|png|webp`
- `female/*.jpg|png|webp`

The demo seeder assigns them to fictitious officers of the matching gender, cycling through the files.
Use photos you have the rights to, such as consenting staff, a licensed stock set, or AI-generated faces. Don't attach
real, identifiable civil servants' photos to fake records.

If this folder is empty, the UI shows a generated illustrated portrait for each officer instead.
Passport photos uploaded through the officer profile (HR Officer / Admin) are stored in `storage/app/public/staff-photos`.
