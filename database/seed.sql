-- ============================================================================
-- StudentHub — Optional Sample Seed Data (For Testing / Practical Exam Demo)
-- Run AFTER schema.sql and policies.sql in the Supabase SQL Editor.
-- Safe to re-run: uses ON CONFLICT DO NOTHING.
-- Note: The frontend does NOT contain hardcoded records; all data comes from DB.
-- ============================================================================

INSERT INTO public.departments (name, description)
VALUES
    ('Computer Science', 'Software engineering, algorithms, AI, and computing systems.'),
    ('Engineering', 'Electrical, mechanical, civil, and industrial engineering programs.'),
    ('Business Administration', 'Finance, marketing, management, and organizational leadership.'),
    ('Arts & Humanities', 'Literature, history, visual design, and communication studies.')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.students (
    student_id,
    full_name,
    email,
    phone,
    gender,
    date_of_birth,
    department_id,
    address,
    enrollment_date,
    status
)
SELECT
    s.student_id,
    s.full_name,
    s.email,
    s.phone,
    s.gender,
    s.date_of_birth,
    d.id,
    s.address,
    s.enrollment_date,
    s.status
FROM (
    VALUES
        ('STU00101', 'Sarah Johnson', 'sarah.johnson@example.edu', '+1-555-0101', 'Female', DATE '2004-03-14', 'Computer Science', '142 Oakridge Ave, Springfield', CURRENT_DATE - INTERVAL '2 days', 'Active'),
        ('STU00102', 'Michael Chen', 'michael.chen@example.edu', '+1-555-0102', 'Male', DATE '2003-08-22', 'Engineering', '88 Maple Street, Apt 4B', CURRENT_DATE - INTERVAL '5 days', 'Active'),
        ('STU00103', 'Aisha Khan', 'aisha.khan@example.edu', '+1-555-0103', 'Female', DATE '2004-11-05', 'Business Administration', '210 Pinecrest Rd', CURRENT_DATE - INTERVAL '9 days', 'Active'),
        ('STU00104', 'Daniel Rivera', 'daniel.rivera@example.edu', '+1-555-0104', 'Male', DATE '2002-06-19', 'Computer Science', '74 Cedar Lane', CURRENT_DATE - INTERVAL '18 days', 'Active'),
        ('STU00105', 'Emily Watson', 'emily.watson@example.edu', '+1-555-0105', 'Female', DATE '2003-12-01', 'Arts & Humanities', '39 Willow Way', CURRENT_DATE - INTERVAL '45 days', 'Inactive'),
        ('STU00106', 'Omar Farooq', 'omar.farooq@example.edu', '+1-555-0106', 'Male', DATE '2004-01-27', 'Engineering', '512 Birchwood Blvd', CURRENT_DATE - INTERVAL '60 days', 'Active')
) AS s(student_id, full_name, email, phone, gender, date_of_birth, dept_name, address, enrollment_date, status)
JOIN public.departments d ON d.name = s.dept_name
ON CONFLICT (student_id) DO NOTHING;
