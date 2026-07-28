INSERT INTO pharmacies (name, address, city, state, zip_code, phone, email) VALUES
('City Pharmacy', '123 Main St', 'New York', 'NY', '10001', '(212) 555-0101', 'info@citypharmacy.com'),
('HealthFirst Drugs', '456 Oak Ave', 'New York', 'NY', '10002', '(212) 555-0202', 'contact@healthfirst.com'),
('Wellness Pharmacy', '789 Pine Rd', 'Los Angeles', 'CA', '90001', '(213) 555-0303', 'hello@wellnessrx.com'),
('MedPlus Pharmacy', '321 Elm St', 'Chicago', 'IL', '60601', '(312) 555-0404', 'support@medplus.com'),
('CareFirst Pharmacy', '654 Maple Dr', 'Houston', 'TX', '77001', '(713) 555-0505', 'care@carefirstrx.com');

INSERT INTO medicines (name, generic_name, category, manufacturer, description, requires_prescription) VALUES
('Paracetamol 500mg', 'Acetaminophen', 'Pain Relief', 'Generic', 'For mild to moderate pain and fever', FALSE),
('Amoxicillin 250mg', 'Amoxicillin', 'Antibiotic', 'Pfizer', 'Treats bacterial infections', TRUE),
('Lisinopril 10mg', 'Lisinopril', 'Blood Pressure', 'Merck', 'ACE inhibitor for hypertension', TRUE),
('Metformin 500mg', 'Metformin', 'Diabetes', 'Bristol Myers', 'For type 2 diabetes', TRUE),
('Ibuprofen 200mg', 'Ibuprofen', 'Pain Relief', 'Advil', 'NSAID for pain and inflammation', FALSE);

INSERT INTO inventory (pharmacy_id, medicine_id, price, stock_quantity) VALUES
(1, 1, 5.99, 200),
(1, 2, 12.50, 50),
(1, 3, 18.75, 30),
(1, 5, 8.49, 150),
(2, 1, 4.99, 250),
(2, 2, 11.99, 60),
(2, 4, 9.99, 120),
(2, 5, 7.99, 180),
(3, 1, 6.49, 150),
(3, 3, 19.99, 20),
(3, 5, 9.29, 100),
(4, 4, 8.99, 90);
