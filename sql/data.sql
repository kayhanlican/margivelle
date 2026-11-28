PRAGMA foreign_keys = ON;

-- Seed data for development and tests.
-- Every account's password is: password123
--
-- Seed school access requests:
--   Casey Morgan (teacher, no school yet) has a pending request to Arbor Creek.
--   Drew Patel (teacher, no school yet) was rejected by Huron Valley.
--   Arbor Creek has two administrators (Morgan Chen, Avery Brooks).
--
-- Seed access codes (dates are far from today so they do not go stale):
--   TAYLR-SEED2  Jordan classes 1-3, 2026-01-01 -> 2030-01-01, lesson plans
--                + notes, emailed to Taylor, redeemed by Taylor (active).
--   ALEXR-SEED3  Jordan class 4, all categories, emailed to Alex, unused.
--   CPYMX-SEED4  Jordan class 5, lesson plans only, no recipient, unused.
--   EXPRD-SEED5  Jordan class 1, 2025, redeemed by Taylor (expired).
--   RVKED-SEED6  Jordan class 6, redeemed by Taylor, revoked 2026-01-02.

-- Schools
INSERT INTO schools (school_id, name, address, city, state, zip_code)
VALUES
    (1, 'Arbor Creek Middle School', '100 School Lane', 'Ann Arbor', 'MI', '48104'),
    (2, 'Huron Valley Middle School', '200 Valley Road', 'Ypsilanti', 'MI', '48197');

-- Users (teachers and admins have a school; substitutes do not)
INSERT INTO users (user_id, fullname, email, password_hash, role, school_id)
VALUES
    (1, 'Jordan Lee', 'jordan.lee@example.com', 'scrypt:32768:8:1$VxZraDGAmpOly6Pp$3a29c62d8f07f0e8ea1515bb5ce05fe561897d62f2823a617d653696a4bf5b58f21efd3454bdbba14cbfbe799facd7d058a3c2afe2dd121f050881a907ecad4d', 'teacher', 1),
    (2, 'Morgan Chen', 'morgan.chen@example.com', 'scrypt:32768:8:1$VxZraDGAmpOly6Pp$3a29c62d8f07f0e8ea1515bb5ce05fe561897d62f2823a617d653696a4bf5b58f21efd3454bdbba14cbfbe799facd7d058a3c2afe2dd121f050881a907ecad4d', 'admin', 1),
    (3, 'Taylor Brooks', 'taylor.brooks@example.com', 'scrypt:32768:8:1$VxZraDGAmpOly6Pp$3a29c62d8f07f0e8ea1515bb5ce05fe561897d62f2823a617d653696a4bf5b58f21efd3454bdbba14cbfbe799facd7d058a3c2afe2dd121f050881a907ecad4d', 'substitute', NULL),
    (4, 'Alex Rivera', 'alex.rivera@example.com', 'scrypt:32768:8:1$VxZraDGAmpOly6Pp$3a29c62d8f07f0e8ea1515bb5ce05fe561897d62f2823a617d653696a4bf5b58f21efd3454bdbba14cbfbe799facd7d058a3c2afe2dd121f050881a907ecad4d', 'substitute', NULL),
    (5, 'Riley Park', 'riley.park@example.com', 'scrypt:32768:8:1$VxZraDGAmpOly6Pp$3a29c62d8f07f0e8ea1515bb5ce05fe561897d62f2823a617d653696a4bf5b58f21efd3454bdbba14cbfbe799facd7d058a3c2afe2dd121f050881a907ecad4d', 'teacher', 1),
    (6, 'Sam Ortiz', 'sam.ortiz@example.com', 'scrypt:32768:8:1$VxZraDGAmpOly6Pp$3a29c62d8f07f0e8ea1515bb5ce05fe561897d62f2823a617d653696a4bf5b58f21efd3454bdbba14cbfbe799facd7d058a3c2afe2dd121f050881a907ecad4d', 'teacher', 2),
    (7, 'Pat Kim', 'pat.kim@example.com', 'scrypt:32768:8:1$VxZraDGAmpOly6Pp$3a29c62d8f07f0e8ea1515bb5ce05fe561897d62f2823a617d653696a4bf5b58f21efd3454bdbba14cbfbe799facd7d058a3c2afe2dd121f050881a907ecad4d', 'admin', 2),
    (8, 'Avery Brooks', 'avery.brooks@example.com', 'scrypt:32768:8:1$VxZraDGAmpOly6Pp$3a29c62d8f07f0e8ea1515bb5ce05fe561897d62f2823a617d653696a4bf5b58f21efd3454bdbba14cbfbe799facd7d058a3c2afe2dd121f050881a907ecad4d', 'admin', 1),
    (9, 'Casey Morgan', 'casey.morgan@example.com', 'scrypt:32768:8:1$VxZraDGAmpOly6Pp$3a29c62d8f07f0e8ea1515bb5ce05fe561897d62f2823a617d653696a4bf5b58f21efd3454bdbba14cbfbe799facd7d058a3c2afe2dd121f050881a907ecad4d', 'teacher', NULL),
    (10, 'Drew Patel', 'drew.patel@example.com', 'scrypt:32768:8:1$VxZraDGAmpOly6Pp$3a29c62d8f07f0e8ea1515bb5ce05fe561897d62f2823a617d653696a4bf5b58f21efd3454bdbba14cbfbe799facd7d058a3c2afe2dd121f050881a907ecad4d', 'teacher', NULL);


-- Every demo account has a verified email address.
UPDATE users SET email_verified_at = '2026-01-01 00:00:00';

-- Classes: Jordan's six, one for Riley (school 1), one for Sam (school 2)
INSERT INTO classes (class_id, class_uuid, teacher_id, name, period, room)
VALUES
    (1, '23e00e8f-81f9-44a7-80c1-2a00bdefa507', 1, 'Mathematics 7', 1, 'Room 201'),
    (2, '23e1d1db-a253-4543-bb64-153a747959cf', 1, 'Algebra I', 2, 'Room 201'),
    (3, 'f1c31b5c-9949-4cde-96ef-0a5e46588811', 1, 'Mathematics 7', 3, 'Room 201'),
    (4, '3402a5df-1687-44e4-a6ba-43c43041d3fa', 1, 'Pre-Algebra', 4, 'Room 201'),
    (5, '19c27a15-7320-42bf-9238-56d357be7a78', 1, 'Algebra I', 5, 'Room 201'),
    (6, '93f57d42-4b72-4529-8a02-6c9f7950dd9f', 1, 'Math Support', 6, 'Room 201'),
    (7, '7b0c5a52-3f0e-4d8e-9a41-5c2d6e8f1a73', 5, 'Science 7', 2, 'Room 105'),
    (8, 'c4d9e2f1-8a6b-4c3d-b5e7-1f2a3b4c5d6e', 6, 'English 8', 1, 'Room 12');

-- Students: one row per class roster entry
INSERT INTO students (student_id, class_id, fullname)
VALUES
    (1, 1, 'Emma Wilson'),
    (2, 1, 'Noah Johnson'),
    (3, 1, 'Olivia Davis'),
    (4, 1, 'Liam Martinez'),
    (5, 1, 'Sophia Anderson'),
    (6, 1, 'Ethan Thompson'),
    (7, 1, 'Ava Robinson'),
    (8, 1, 'Mason Clark'),
    (9, 2, 'Isabella Lewis'),
    (10, 2, 'Lucas Walker'),
    (11, 2, 'Mia Hall'),
    (12, 2, 'Benjamin Allen'),
    (13, 2, 'Charlotte Young'),
    (14, 2, 'Henry King'),
    (15, 2, 'Amelia Wright'),
    (16, 2, 'James Scott'),
    (17, 3, 'Harper Green'),
    (18, 3, 'Alexander Baker'),
    (19, 3, 'Evelyn Adams'),
    (20, 3, 'Daniel Nelson'),
    (21, 3, 'Abigail Carter'),
    (22, 3, 'Michael Mitchell'),
    (23, 3, 'Ella Perez'),
    (24, 3, 'Sebastian Roberts'),
    (25, 4, 'Scarlett Turner'),
    (26, 4, 'Jack Phillips'),
    (27, 4, 'Grace Campbell'),
    (28, 4, 'Owen Parker'),
    (29, 4, 'Chloe Evans'),
    (30, 4, 'Samuel Edwards'),
    (31, 4, 'Emma Wilson'),
    (32, 4, 'Sophia Anderson'),
    (33, 5, 'Olivia Davis'),
    (34, 5, 'Ava Robinson'),
    (35, 5, 'Lucas Walker'),
    (36, 5, 'Benjamin Allen'),
    (37, 5, 'James Scott'),
    (38, 5, 'Alexander Baker'),
    (39, 5, 'Abigail Carter'),
    (40, 5, 'Grace Campbell'),
    (41, 6, 'Noah Johnson'),
    (42, 6, 'Ethan Thompson'),
    (43, 6, 'Mia Hall'),
    (44, 6, 'Henry King'),
    (45, 6, 'Daniel Nelson'),
    (46, 6, 'Sebastian Roberts'),
    (47, 7, 'Nora Bell'),
    (48, 7, 'Caleb Reed'),
    (49, 7, 'Maya Ford'),
    (50, 8, 'Leo Grant'),
    (51, 8, 'Zoe Hayes'),
    (52, 8, 'Ivy Lane');

-- Lesson plans
INSERT INTO lesson_plans (class_id, title, content, lesson_date)
VALUES
    (1, 'Introduction to Fractions', 'Begin with a 10-minute review of equivalent fractions. Then complete worksheet pages 1-3. Students may work in pairs. Collect worksheets before the end of class.', '2026-11-09'),
    (2, 'Solving Linear Equations', 'Review one-step equations. Introduce two-step equations using examples on the board. Students should complete exercises 1-15 independently.', '2026-11-09'),
    (3, 'Ratios and Proportions', 'Start with the warm-up problems on the board. Review equivalent ratios and introduce proportions. Students should complete practice problems 1-12.', '2026-11-09'),
    (4, 'Order of Operations', 'Review PEMDAS using the examples in the substitute folder. Complete the guided practice as a class, then allow students to begin the independent worksheet.', '2026-11-09'),
    (5, 'Graphing Linear Equations', 'Review slope and y-intercept. Demonstrate how to graph equations in slope-intercept form. Students should complete graphing exercises 1-10.', '2026-11-09'),
    (6, 'Multiplication and Division Review', 'Students should complete the diagnostic warm-up first. Review any problems missed by several students, then work through the practice packet in small groups.', '2026-11-09'),
    (1, 'Adding and Subtracting Fractions', 'Review common denominators. Work through three examples together. Students should complete the assigned practice problems.', '2026-11-10'),
    (2, 'Two-Step Equations Practice', 'Begin with five warm-up equations. Review common mistakes from yesterday and have students complete the two-step equations worksheet.', '2026-11-10'),
    (3, 'Unit Rates', 'Introduce unit rates using real-world examples. Students may work with a partner on the grocery price comparison activity.', '2026-11-10'),
    (4, 'Evaluating Expressions', 'Review substitution and order of operations. Complete examples 1-4 together and assign problems 5-18 independently.', '2026-11-10'),
    (5, 'Slope from Two Points', 'Review the slope formula and complete examples on the board. Students should work independently on the slope practice sheet.', '2026-11-10'),
    (6, 'Fractions Review', 'Use the fraction manipulatives in the cabinet if needed. Focus on equivalent fractions and finding common denominators.', '2026-11-10'),
    (1, 'Multiplying Fractions', 'Review simplifying fractions before multiplication. Complete guided examples, then assign worksheet pages 4-5.', '2026-11-11'),
    (2, 'Variables on Both Sides', 'Introduce equations with variables on both sides. Work through examples carefully before students begin independent practice.', '2026-11-11'),
    (3, 'Percent Problems', 'Review converting between fractions, decimals, and percentages. Students should complete the percent word-problem activity.', '2026-11-11'),
    (4, 'Combining Like Terms', 'Review coefficients and like terms. Students should complete the guided notes and then the short practice assignment.', '2026-11-11'),
    (5, 'Writing Linear Equations', 'Students will write equations from graphs and tables. Review slope-intercept form before beginning the activity.', '2026-11-11'),
    (6, 'Individual Math Practice', 'Students should work on their assigned practice folders. Check in individually with students who need help.', '2026-11-11'),
    (1, 'Dividing Fractions', 'Introduce the keep-change-flip method after reviewing reciprocal fractions. Complete the practice sheet.', '2026-11-12'),
    (2, 'Equation Review', 'Use the review packet to prepare students for Friday''s quiz. Students may work in pairs after the first 15 minutes.', '2026-11-12'),
    (3, 'Proportions Review', 'Complete the proportions review packet. Students may use their notes from earlier in the week.', '2026-11-12'),
    (4, 'Distributive Property', 'Introduce the distributive property using area models. Students should complete practice problems 1-16.', '2026-11-12'),
    (5, 'Linear Equations Review', 'Review graphing, slope, and writing equations. Students should complete the study guide.', '2026-11-12'),
    (6, 'Quiz Corrections', 'Students should complete corrections from their previous quizzes and explain each corrected answer.', '2026-11-12'),
    (1, 'Fractions Review', 'Review the week''s fraction concepts using the review game. Students should turn in all unfinished worksheets.', '2026-11-13'),
    (2, 'Linear Equations Quiz', 'Students should complete the quiz independently. No notes are allowed. Calculators may be used.', '2026-11-13'),
    (3, 'Ratios and Proportions Quiz', 'Give students five minutes to review before distributing the quiz. Collect all quizzes before dismissal.', '2026-11-13'),
    (4, 'Expressions Review', 'Complete the expressions review activity. Students may work in groups of three.', '2026-11-13'),
    (5, 'Linear Functions Quiz', 'Students should complete the quiz independently. Early finishers may work quietly on missing assignments.', '2026-11-13'),
    (6, 'Weekly Check-In', 'Review student progress from the week. Students should finish missing work and organize their math folders.', '2026-11-13'),
    (7, 'Cells and Microscopes', 'Review microscope safety, then complete the onion-cell lab in pairs.', '2030-01-07'),
    (8, 'Persuasive Essay Outline', 'Students draft a thesis and three supporting points for their persuasive essay.', '2030-01-07');

-- Classroom notes
INSERT INTO classroom_notes (class_id, title, content)
VALUES
    (1, 'Classroom Procedures', 'Students enter quietly and begin the warm-up on the board. Attendance should be taken during the first five minutes.'),
    (1, 'Dismissal Instructions', 'Students should remain seated until the bell rings. Remind everyone to clean their desks before leaving.'),
    (1, 'Materials', 'Extra pencils, rulers, and calculators are located in the cabinet beside the whiteboard.'),
    (2, 'Classroom Expectations', 'Students may use calculators when instructed. Group work is allowed only during designated activities.'),
    (2, 'Assignment Collection', 'Completed assignments should be placed in the blue tray on the front table.'),
    (2, 'Early Finishers', 'Students who finish early should work on missing assignments or read quietly. Please do not allow students to leave the classroom early.'),
    (3, 'Class Routine', 'Students should begin the daily warm-up immediately after entering. Review the warm-up after approximately seven minutes.'),
    (3, 'Group Work', 'Students may work with their assigned table groups unless otherwise stated in the lesson plan.'),
    (3, 'Technology', 'Chromebooks should remain closed unless the lesson plan specifically asks students to use them.'),
    (4, 'Classroom Procedures', 'This class returns from lunch and may take a few minutes to settle down. Begin the warm-up immediately to help students transition.'),
    (4, 'Calculators', 'Calculators are stored in numbered pockets near the teacher desk. Make sure all calculators are returned before dismissal.'),
    (4, 'Homework', 'Homework should be written on the board during the final five minutes of class.'),
    (5, 'Class Expectations', 'Students should work independently during the warm-up. Partner work is permitted only when indicated in the lesson plan.'),
    (5, 'Graph Paper', 'Graph paper is located on the second shelf beside the printer. Students may take additional sheets as needed.'),
    (5, 'End of Class', 'Please leave the final three minutes for students to write down homework and return classroom materials.'),
    (6, 'Small Group Class', 'This is a smaller support class. Students may be working on different skills and assignments depending on their individual needs.'),
    (6, 'Student Help', 'Circulate frequently and check student work as they progress. Encourage students to explain their reasoning rather than only giving answers.'),
    (6, 'Missing Work', 'Students may use the final portion of class to complete missing mathematics assignments from their regular classes.'),
    (7, 'Lab Safety', 'Goggles are in the bin by the sink. No food or drink at lab tables.'),
    (8, 'Reading Time', 'Students read silently for the first ten minutes of class.');

-- Seating charts
INSERT INTO seating_charts (seating_chart_id, class_id, name, row_count, column_count)
VALUES
    (1, 1, 'Default Seating Chart', 2, 4),
    (2, 2, 'Default Seating Chart', 2, 4),
    (3, 3, 'Default Seating Chart', 2, 4),
    (4, 4, 'Default Seating Chart', 2, 4),
    (5, 5, 'Default Seating Chart', 2, 4),
    (6, 6, 'Default Seating Chart', 2, 3);

-- Seats (students point at the per-class student rows)
INSERT INTO seating_assignments (seating_chart_id, student_id, row, column)
VALUES
    (1, 1, 1, 1),
    (1, 2, 1, 2),
    (1, 3, 1, 3),
    (1, 4, 1, 4),
    (1, 5, 2, 1),
    (1, 6, 2, 2),
    (1, 7, 2, 3),
    (1, 8, 2, 4),
    (2, 9, 1, 1),
    (2, 10, 1, 2),
    (2, 11, 1, 3),
    (2, 12, 1, 4),
    (2, 13, 2, 1),
    (2, 14, 2, 2),
    (2, 15, 2, 3),
    (2, 16, 2, 4),
    (3, 17, 1, 1),
    (3, 18, 1, 2),
    (3, 19, 1, 3),
    (3, 20, 1, 4),
    (3, 21, 2, 1),
    (3, 22, 2, 2),
    (3, 23, 2, 3),
    (3, 24, 2, 4),
    (4, 25, 1, 1),
    (4, 26, 1, 2),
    (4, 27, 1, 3),
    (4, 28, 1, 4),
    (4, 29, 2, 1),
    (4, 30, 2, 2),
    (4, 31, 2, 3),
    (4, 32, 2, 4),
    (5, 33, 1, 1),
    (5, 34, 1, 2),
    (5, 35, 1, 3),
    (5, 36, 1, 4),
    (5, 37, 2, 1),
    (5, 38, 2, 2),
    (5, 39, 2, 3),
    (5, 40, 2, 4),
    (6, 41, 1, 1),
    (6, 42, 1, 2),
    (6, 43, 1, 3),
    (6, 44, 2, 1),
    (6, 45, 2, 2),
    (6, 46, 2, 3);

-- Access codes
INSERT INTO access_codes (access_code_id, code, teacher_id, starts_at, ends_at, share_lesson_plans, share_notes, share_roster, share_seating_chart, recipient_email, shared_at, revoked_at, redeemed_by, redeemed_at)
VALUES
    (1, 'TAYLR-SEED2', 1, '2026-01-01 00:00:00', '2030-01-01 00:00:00', 1, 1, 0, 0, 'taylor.brooks@example.com', '2026-01-01 08:00:00', NULL, 3, '2026-01-01 12:00:00'),
    (2, 'ALEXR-SEED3', 1, '2026-01-01 00:00:00', '2030-01-01 00:00:00', 1, 1, 1, 1, 'alex.rivera@example.com', '2026-01-01 08:00:00', NULL, NULL, NULL),
    (3, 'CPYMX-SEED4', 1, '2026-01-01 00:00:00', '2030-01-01 00:00:00', 1, 0, 0, 0, NULL, NULL, NULL, NULL, NULL),
    (4, 'EXPRD-SEED5', 1, '2025-01-01 00:00:00', '2025-06-01 00:00:00', 1, 0, 0, 0, NULL, NULL, NULL, 3, '2025-01-02 12:00:00'),
    (5, 'RVKED-SEED6', 1, '2026-01-01 00:00:00', '2030-01-01 00:00:00', 1, 0, 0, 0, NULL, NULL, '2026-01-02 00:00:00', 3, '2026-01-01 12:00:00');

-- Classes covered by each access code
INSERT INTO access_code_classes (access_code_id, class_id)
VALUES
    (1, 1),
    (1, 2),
    (1, 3),
    (2, 4),
    (3, 5),
    (4, 1),
    (5, 6);

-- School access requests
INSERT INTO school_access_requests (request_id, teacher_id, school_id, message, status, created_at, decided_at, decided_by, decision_reason)
VALUES
    (1, 9, 1, 'I teach 8th grade science in Room 112 starting this semester.', 'pending', '2026-11-16 14:30:00', NULL, NULL, NULL),
    (2, 10, 2, 'Covering English electives this year.', 'rejected', '2026-11-10 09:00:00', '2026-11-11 16:00:00', 7, 'We could not match this email to our staff list. Please use your school email.');
