-- Fictional development seed data for local PostgreSQL / Supabase testing ONLY.
-- Do NOT use real patient data in development environments.

INSERT INTO hospitals (name, type, address, city, phone, hours, specialties, latitude, longitude, emergency_available)
VALUES
  ('Harborview Community Hospital', 'Community Hospital', '420 Civic Center Way', 'Portland', '555-010-2400', 'Open 24 Hours', 'Emergency, Cardiology, Internal Medicine, Pediatrics', 45.5152, -122.6784, TRUE),
  ('Cedar Park Primary Clinic', 'Primary Clinic', '1188 Hawthorne Blvd', 'Portland', '555-010-3190', 'Mon-Sat 8:00 AM - 6:00 PM', 'Family Medicine, Preventive Care, Immunizations', 45.5122, -122.6540, FALSE),
  ('Westside Diagnostics & Lab', 'Diagnostic Center', '890 NW Flanders St', 'Portland', '555-010-4420', 'Mon-Fri 7:00 AM - 5:00 PM', 'Blood Work, Imaging, ECG, Ultrasound', 45.5256, -122.6798, FALSE),
  ('Riverbend Urgent Care', 'Urgent Care', '2150 SE Division St', 'Portland', '555-010-5810', 'Daily 7:00 AM - 10:00 PM', 'Urgent Care, Minor Injuries, X-Ray', 45.5048, -122.6432, TRUE);
