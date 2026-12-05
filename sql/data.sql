PRAGMA foreign_keys = ON;

-- Seed data for development and tests.
-- Every account's password is: password123
--
-- Jordan Lee teaches six classes on a realistic, uneven week: classes meet
-- four, three, or two days (none all five), one at a different time and
-- period on Fridays, and Math Support meets only on Friday with no period
-- number.
-- The data includes an example of each case the app shows:
--   students with no needs, one need, several needs, only a note, a note and
--   support details; classes with two seating charts, a partly seated chart,
--   and no chart; lesson plans in the past, today, and coming up (dated from
--   today when the database is built); a class with no plans or notes; and
--   substitute reports that are read, unread, and from a deleted account.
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
INSERT INTO classes (class_id, class_uuid, teacher_id, name, room)
VALUES
    (1, '23e00e8f-81f9-44a7-80c1-2a00bdefa507', 1, 'Mathematics 7', 'Room 201'),
    (2, '23e1d1db-a253-4543-bb64-153a747959cf', 1, 'Algebra I', 'Room 201'),
    (3, 'f1c31b5c-9949-4cde-96ef-0a5e46588811', 1, 'Mathematics 7', 'Room 204'),
    (4, '3402a5df-1687-44e4-a6ba-43c43041d3fa', 1, 'Pre-Algebra', 'Room 201'),
    (5, '19c27a15-7320-42bf-9238-56d357be7a78', 1, 'Algebra I', 'Room 214'),
    (6, '93f57d42-4b72-4529-8a02-6c9f7950dd9f', 1, 'Math Support', 'Library'),
    (7, '7b0c5a52-3f0e-4d8e-9a41-5c2d6e8f1a73', 5, 'Science 7', 'Room 105'),
    (8, 'c4d9e2f1-8a6b-4c3d-b5e7-1f2a3b4c5d6e', 6, 'English 8', 'Room 12');

-- When each class meets, as in a typical middle school: no class meets all
-- five days.  Some meet four days, some Monday, Wednesday, and Friday, some
-- twice a week in longer Tuesday/Thursday blocks, and Math Support once.
-- Jordan's week:
--   Mon  8:00 Mathematics 7 (P1), 10:30 Mathematics 7 (P3), 11:30 Pre-Algebra (P4)
--   Tue  8:00 Mathematics 7 (P1), 9:30-10:45 Algebra I (P2), 12:40-2:00 Algebra I (P5)
--   Wed  as Monday
--   Thu  as Tuesday
--   Fri  11:30 Pre-Algebra (P4), 1:00 Mathematics 7 (P5, later than on
--        Monday and Wednesday), 2:10-2:55 Math Support (no period)
INSERT INTO class_meetings (class_id, weekday, period, start_time, end_time)
VALUES
    (1, 'mon', 1, '08:00', '08:50'),
    (1, 'tue', 1, '08:00', '08:50'),
    (1, 'wed', 1, '08:00', '08:50'),
    (1, 'thu', 1, '08:00', '08:50'),
    (2, 'tue', 2, '09:30', '10:45'),
    (2, 'thu', 2, '09:30', '10:45'),
    (3, 'mon', 3, '10:30', '11:20'),
    (3, 'wed', 3, '10:30', '11:20'),
    (3, 'fri', 5, '13:00', '13:50'),
    (4, 'mon', 4, '11:30', '12:20'),
    (4, 'wed', 4, '11:30', '12:20'),
    (4, 'fri', 4, '11:30', '12:20'),
    (5, 'tue', 5, '12:40', '14:00'),
    (5, 'thu', 5, '12:40', '14:00'),
    (6, 'fri', NULL, '14:10', '14:55'),
    (7, 'mon', 2, '09:00', '09:50'),
    (7, 'tue', 2, '09:00', '09:50'),
    (7, 'thu', 2, '09:00', '09:50'),
    (7, 'fri', 2, '09:00', '09:50'),
    (8, 'mon', 1, '08:30', '09:20'),
    (8, 'wed', 1, '08:30', '09:20'),
    (8, 'fri', 1, '08:30', '09:20');

-- Students: one row per class roster entry.  support_needs, support_note,
-- and note are set below for the students who have them.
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
    (9, 1, 'Lily Moore'),
    (10, 1, 'Jacob Hill'),
    (11, 2, 'Isabella Lewis'),
    (12, 2, 'Lucas Walker'),
    (13, 2, 'Mia Hall'),
    (14, 2, 'Benjamin Allen'),
    (15, 2, 'Charlotte Young'),
    (16, 2, 'Henry King'),
    (17, 2, 'Amelia Wright'),
    (18, 3, 'Harper Green'),
    (19, 3, 'Alexander Baker'),
    (20, 3, 'Evelyn Adams'),
    (21, 3, 'Daniel Nelson'),
    (22, 3, 'Abigail Carter'),
    (23, 3, 'Michael Mitchell'),
    (24, 3, 'Ella Perez'),
    (25, 3, 'Sebastian Roberts'),
    (26, 3, 'Aria Lopez'),
    (27, 4, 'Scarlett Turner'),
    (28, 4, 'Jack Phillips'),
    (29, 4, 'Grace Campbell'),
    (30, 4, 'Owen Parker'),
    (31, 4, 'Chloe Evans'),
    (32, 4, 'Samuel Edwards'),
    (33, 4, 'Emma Wilson'),
    (34, 4, 'Sophia Anderson'),
    (35, 5, 'Olivia Davis'),
    (36, 5, 'Lucas Walker'),
    (37, 5, 'James Scott'),
    (38, 5, 'Abigail Carter'),
    (39, 5, 'Wyatt Cole'),
    (40, 5, 'Nora Price'),
    (41, 6, 'Noah Johnson'),
    (42, 6, 'Ethan Thompson'),
    (43, 6, 'Mia Hall'),
    (44, 6, 'Henry King'),
    (45, 6, 'Daniel Nelson'),
    (46, 6, 'Sebastian Roberts'),
    (47, 7, 'Nora Bell'),
    (48, 7, 'Caleb Reed'),
    (49, 7, 'Maya Ford'),
    (50, 7, 'Eli Ward'),
    (51, 8, 'Leo Grant'),
    (52, 8, 'Zoe Hayes'),
    (53, 8, 'Ivy Lane');

-- One need, and the same student's need in another class.
UPDATE students
SET support_needs = 'medical',
    support_note = 'Severe peanut allergy. EpiPen is in the top drawer of the teacher''s desk; call the office right away if he has a reaction.'
WHERE student_id IN (2, 41);
UPDATE students
SET support_needs = 'behavior',
    support_note = 'Works best with a short movement break. If he gets restless, send him to drop papers at the office.'
WHERE student_id = 4;
-- Several needs, with a note as well.
UPDATE students
SET support_needs = 'plan,learning',
    support_note = '504 plan: extra time on quizzes and tests, and instructions read aloud if she asks.',
    note = 'Sits in the front row by choice.'
WHERE student_id = 7;
UPDATE students
SET support_needs = 'medical,language',
    support_note = 'Type 1 diabetes: she may check her blood sugar and eat a snack at any time. Spanish is spoken at home; written directions help.'
WHERE student_id = 9;
UPDATE students
SET support_needs = 'learning',
    support_note = 'Dyslexia: give him the large-print copy from the blue folder, and read word problems aloud if he asks.'
WHERE student_id = 14;
UPDATE students
SET support_needs = 'plan',
    support_note = '504 plan for anxiety: she may step into the hallway for a minute. Please don''t call on her without warning.'
WHERE student_id = 20;
UPDATE students
SET support_needs = 'language',
    support_note = 'New to English. Jack Phillips sits next to her and helps translate; her bilingual glossary is on her desk.'
WHERE student_id = 29;
UPDATE students
SET support_needs = 'medical',
    support_note = 'Asthma: her inhaler is in the front pocket of her backpack.'
WHERE student_id = 49;
-- Only a note.
UPDATE students SET note = 'Strong at mental math. Ask her to explain her steps to the class.'
WHERE student_id = 1;
UPDATE students SET note = 'Happy to help hand out materials.'
WHERE student_id = 5;
UPDATE students SET note = 'Often finishes early. There is an extension packet in his folder.'
WHERE student_id = 12;
UPDATE students SET note = 'Leaves 10 minutes early on Wednesdays for band.'
WHERE student_id = 24;
UPDATE students SET note = 'Grace''s study buddy; keep them seated together.'
WHERE student_id = 28;

-- Lesson plans.  Mathematics 7 (first period), Pre-Algebra, and Math Support
-- have only past plans; Algebra I (second period) and Mathematics 7 (third)
-- have plans dated around today; Algebra I (sixth) has none.
INSERT INTO lesson_plans (class_id, title, content, lesson_date)
VALUES
    (1, 'Introduction to Fractions', 'Begin with a 10-minute review of equivalent fractions. Then complete worksheet pages 1-3. Students may work in pairs. Collect worksheets before the end of class.', '2026-11-09'),
    (1, 'Adding and Subtracting Fractions', 'Review common denominators. Work through three examples together. Students should complete the assigned practice problems.', '2026-11-10'),
    (1, 'Multiplying Fractions', 'Review simplifying fractions before multiplication. Complete guided examples, then assign worksheet pages 4-5.', '2026-11-11'),
    (1, 'Dividing Fractions', 'Introduce the keep-change-flip method after reviewing reciprocal fractions. Complete the practice sheet.', '2026-11-12'),
    (1, 'Fractions Review', 'Review the week''s fraction concepts using the review game. Students should turn in all unfinished worksheets.', '2026-11-13'),
    (2, 'Solving Linear Equations', 'Review one-step equations. Introduce two-step equations using examples on the board. Students should complete exercises 1-15 independently.', date('now', 'localtime', '-7 days')),
    (2, 'Two-Step Equations Practice', 'Begin with five warm-up equations. Review common mistakes from last class and have students complete the two-step equations worksheet.', date('now', 'localtime', '-2 days')),
    (2, 'Variables on Both Sides', 'Introduce equations with variables on both sides. Work through examples 1-4 on the board before students begin the practice set. Answer key is in the top desk drawer.', date('now', 'localtime')),
    (2, 'Equation Review', 'Use the review packet to prepare for the quiz. Students may work in pairs after the first 15 minutes.', date('now', 'localtime', '+2 days')),
    (2, 'Linear Equations Quiz', 'Students complete the quiz independently. No notes; calculators are allowed.', date('now', 'localtime', '+7 days')),
    (3, 'Ratios and Proportions', 'Start with the warm-up problems on the board. Review equivalent ratios and introduce proportions. Students should complete practice problems 1-12.', date('now', 'localtime', '-5 days')),
    (3, 'Unit Rates', 'Introduce unit rates using real-world examples. Students may work with a partner on the grocery price comparison activity.', date('now', 'localtime', '-1 days')),
    (3, 'Percent Problems', 'Review converting between fractions, decimals, and percentages. Students should complete the percent word-problem activity.', date('now', 'localtime', '+3 days')),
    (4, 'Order of Operations', 'Review PEMDAS using the examples in the substitute folder. Complete the guided practice as a class, then allow students to begin the independent worksheet.', '2026-11-10'),
    (4, 'Evaluating Expressions', 'Review substitution and order of operations. Complete examples 1-4 together and assign problems 5-18 independently.', '2026-11-12'),
    (6, 'Fractions Review', 'Use the fraction manipulatives in the cabinet if needed. Focus on equivalent fractions and finding common denominators.', '2026-11-06'),
    (6, 'Individual Math Practice', 'Students should work on their assigned practice folders. Check in individually with students who need help.', '2026-11-13'),
    (7, 'Cells and Microscopes', 'Review microscope safety, then complete the onion-cell lab in pairs.', '2030-01-07'),
    (8, 'Persuasive Essay Outline', 'Students draft a thesis and three supporting points for their persuasive essay.', '2030-01-07');

-- Classroom notes (Algebra I, sixth period, has none)
INSERT INTO classroom_notes (class_id, title, content)
VALUES
    (1, 'Classroom Procedures', 'Students enter quietly and begin the warm-up on the board. Attendance should be taken during the first five minutes.'),
    (1, 'Dismissal Instructions', 'Students should remain seated until the bell rings. Remind everyone to clean their desks before leaving.'),
    (1, 'Materials', 'Extra pencils, rulers, and calculators are located in the cabinet beside the whiteboard.'),
    (2, 'Block Period', 'This is a 75-minute block. Give students a two-minute stretch break halfway through.'),
    (2, 'Assignment Collection', 'Completed assignments should be placed in the blue tray on the front table.'),
    (3, 'Different Room', 'This section meets in Room 204, across the hall. The door code is on the sticky note in the substitute folder.'),
    (3, 'Technology', 'Chromebooks should remain closed unless the lesson plan specifically asks students to use them.'),
    (4, 'Before Lunch', 'This class is right before lunch, and students get restless in the last ten minutes. Save the review game for the end.'),
    (4, 'Calculators', 'Calculators are stored in numbered pockets near the teacher desk. Make sure all calculators are returned before dismissal.'),
    (6, 'Small Group Class', 'This is a smaller support class. Students may be working on different skills and assignments depending on their individual needs.'),
    (6, 'Student Help', 'Circulate frequently and check student work as they progress. Encourage students to explain their reasoning rather than only giving answers.'),
    (6, 'Missing Work', 'Students may use the final portion of class to complete missing mathematics assignments from their regular classes.'),
    (7, 'Lab Safety', 'Goggles are in the bin by the sink. No food or drink at lab tables.'),
    (8, 'Reading Time', 'Students read silently for the first ten minutes of class.');

-- Seating charts: two for Mathematics 7 (first period), one partly seated
-- chart for the third-period section, none for either Algebra I.
INSERT INTO seating_charts (seating_chart_id, class_id, name, row_count, column_count)
VALUES
    (1, 1, 'Rows', 2, 5),
    (2, 1, 'Lab groups', 2, 4),
    (3, 3, 'Default Seating Chart', 3, 4),
    (4, 4, 'Default Seating Chart', 2, 4),
    (6, 6, 'Default Seating Chart', 2, 3);

-- Seats (students point at the per-class student rows)
INSERT INTO seating_assignments (seating_chart_id, student_id, row, column)
VALUES
    (1, 1, 1, 1), (1, 2, 1, 2), (1, 3, 1, 3), (1, 4, 1, 4), (1, 5, 1, 5),
    (1, 6, 2, 1), (1, 7, 2, 2), (1, 8, 2, 3), (1, 9, 2, 4), (1, 10, 2, 5),
    (2, 1, 1, 1), (2, 3, 1, 2), (2, 5, 2, 1), (2, 7, 2, 2),
    (2, 2, 1, 3), (2, 4, 1, 4), (2, 9, 2, 3), (2, 10, 2, 4),
    (3, 18, 1, 1), (3, 19, 1, 2), (3, 20, 1, 3), (3, 21, 1, 4),
    (3, 22, 2, 1), (3, 23, 2, 2), (3, 25, 3, 1),
    (4, 27, 1, 1), (4, 28, 1, 2), (4, 29, 1, 3), (4, 30, 1, 4),
    (4, 31, 2, 1), (4, 32, 2, 2), (4, 33, 2, 3), (4, 34, 2, 4),
    (6, 41, 1, 1), (6, 42, 1, 2), (6, 43, 1, 3),
    (6, 44, 2, 1), (6, 45, 2, 2), (6, 46, 2, 3);

-- Substitute reports: Jordan has read the Algebra I one, not yet the
-- Mathematics 7 one; the sixth-period one is from an account since deleted.
INSERT INTO class_reports (class_id, author_id, author_name, report_date, summary, covered, student_notes, follow_up, read_at)
VALUES
    (2, 3, 'Taylor Brooks', date('now', 'localtime', '-7 days'),
     'Good class. Everyone finished the warm-up and most of exercises 1-15.',
     'Two-step equations, examples on the board, exercises 1-15.',
     'Lucas finished early and used the extension packet.',
     NULL,
     datetime('now', '-6 days')),
    (3, 3, 'Taylor Brooks', date('now', 'localtime', '-1 days'),
     'A little noisy after lunch, but the partner activity went well.',
     'Unit rates and the grocery price comparison.',
     'Evelyn stepped out for a minute, as her plan allows. Ella left early for band.',
     'Three students did not finish the comparison sheet; it is in the tray.',
     NULL),
    (5, NULL, 'Jamie Fox', '2026-10-20',
     'Quiet day. Students worked through the slope practice sheet.',
     NULL, NULL, NULL,
     '2026-10-21 08:00:00');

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
