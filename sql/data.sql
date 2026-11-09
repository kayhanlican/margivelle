PRAGMA foreign_keys = ON;

-- ============================================
-- SCHOOLS
-- ============================================
INSERT INTO
    schools (
        school_id,
        name,
        address,
        city,
        state,
        zip_code
    )
VALUES
    (
        1,
        'Arbor Creek Middle School',
        '100 School Lane',
        'Ann Arbor',
        'MI',
        '48104'
    );

-- ============================================
-- USERS
-- Password for all accounts: password123
--
-- Teachers and admins belong to a school.
-- Substitutes do not require a school.
-- ============================================
INSERT INTO
    users (
        user_id,
        fullname,
        email,
        password_hash,
        role,
        school_id
    )
VALUES
    (
        1,
        'Jordan Lee',
        'jordan.lee@example.com',
        'sha512$8e7a24cdd91f4b0a9e8c71f235b642ad$d65d901ef502977d728b55e01d24574ea107d529c9e412d5b5e2e63f73942e545cc47ee3e8a2cef696cdbcf047a2f68e65f445d5c995823f81f10fbe5fd8ccef',
        'teacher',
        1
    ),
    (
        2,
        'Morgan Chen',
        'morgan.chen@example.com',
        'sha512$8e7a24cdd91f4b0a9e8c71f235b642ad$d65d901ef502977d728b55e01d24574ea107d529c9e412d5b5e2e63f73942e545cc47ee3e8a2cef696cdbcf047a2f68e65f445d5c995823f81f10fbe5fd8ccef',
        'admin',
        1
    ),
    (
        3,
        'Taylor Brooks',
        'taylor.brooks@example.com',
        'sha512$8e7a24cdd91f4b0a9e8c71f235b642ad$d65d901ef502977d728b55e01d24574ea107d529c9e412d5b5e2e63f73942e545cc47ee3e8a2cef696cdbcf047a2f68e65f445d5c995823f81f10fbe5fd8ccef',
        'substitute',
        NULL
    ),
    (
        4,
        'Alex Rivera',
        'alex.rivera@example.com',
        'sha512$8e7a24cdd91f4b0a9e8c71f235b642ad$d65d901ef502977d728b55e01d24574ea107d529c9e412d5b5e2e63f73942e545cc47ee3e8a2cef696cdbcf047a2f68e65f445d5c995823f81f10fbe5fd8ccef',
        'substitute',
        NULL
    );

-- ============================================
-- CLASSES
--
-- teacher_id references users.user_id.
-- Each class has a permanent UUID.
-- ============================================
INSERT INTO
    classes (
        class_id,
        class_uuid,
        teacher_id,
        school_id,
        name,
        period,
        room
    )
VALUES
    (
        1,
        '23e00e8f-81f9-44a7-80c1-2a00bdefa507',
        1,
        1,
        'Mathematics 7',
        1,
        'Room 201'
    ),
    (
        2,
        '23e1d1db-a253-4543-bb64-153a747959cf',
        1,
        1,
        'Algebra I',
        2,
        'Room 201'
    ),
    (
        3,
        'f1c31b5c-9949-4cde-96ef-0a5e46588811',
        1,
        1,
        'Mathematics 7',
        3,
        'Room 201'
    ),
    (
        4,
        '3402a5df-1687-44e4-a6ba-43c43041d3fa',
        1,
        1,
        'Pre-Algebra',
        4,
        'Room 201'
    ),
    (
        5,
        '19c27a15-7320-42bf-9238-56d357be7a78',
        1,
        1,
        'Algebra I',
        5,
        'Room 201'
    ),
    (
        6,
        '93f57d42-4b72-4529-8a02-6c9f7950dd9f',
        1,
        1,
        'Math Support',
        6,
        'Room 201'
    );

-- ============================================
-- CLASS MEMBERS
--
-- Jordan Lee has permanent access
-- to all six classes.
-- ============================================
INSERT INTO
    class_members (class_id, user_id, access_role)
VALUES
    (1, 1, 'teacher'),
    (2, 1, 'teacher'),
    (3, 1, 'teacher'),
    (4, 1, 'teacher'),
    (5, 1, 'teacher'),
    (6, 1, 'teacher');

-- ============================================
-- STUDENTS
-- ============================================
INSERT INTO
    students (student_id, school_id, fullname)
VALUES
    (1, 1, 'Emma Wilson'),
    (2, 1, 'Noah Johnson'),
    (3, 1, 'Olivia Davis'),
    (4, 1, 'Liam Martinez'),
    (5, 1, 'Sophia Anderson'),
    (6, 1, 'Ethan Thompson'),
    (7, 1, 'Ava Robinson'),
    (8, 1, 'Mason Clark'),
    (9, 1, 'Isabella Lewis'),
    (10, 1, 'Lucas Walker'),
    (11, 1, 'Mia Hall'),
    (12, 1, 'Benjamin Allen'),
    (13, 1, 'Charlotte Young'),
    (14, 1, 'Henry King'),
    (15, 1, 'Amelia Wright'),
    (16, 1, 'James Scott'),
    (17, 1, 'Harper Green'),
    (18, 1, 'Alexander Baker'),
    (19, 1, 'Evelyn Adams'),
    (20, 1, 'Daniel Nelson'),
    (21, 1, 'Abigail Carter'),
    (22, 1, 'Michael Mitchell'),
    (23, 1, 'Ella Perez'),
    (24, 1, 'Sebastian Roberts'),
    (25, 1, 'Scarlett Turner'),
    (26, 1, 'Jack Phillips'),
    (27, 1, 'Grace Campbell'),
    (28, 1, 'Owen Parker'),
    (29, 1, 'Chloe Evans'),
    (30, 1, 'Samuel Edwards');

-- ============================================
-- CLASS ENROLLMENTS
-- ============================================
INSERT INTO
    class_enrollments (class_id, student_id)
VALUES
    -- Period 1: Mathematics 7
    (1, 1),
    (1, 2),
    (1, 3),
    (1, 4),
    (1, 5),
    (1, 6),
    (1, 7),
    (1, 8),
    -- Period 2: Algebra I
    (2, 9),
    (2, 10),
    (2, 11),
    (2, 12),
    (2, 13),
    (2, 14),
    (2, 15),
    (2, 16),
    -- Period 3: Mathematics 7
    (3, 17),
    (3, 18),
    (3, 19),
    (3, 20),
    (3, 21),
    (3, 22),
    (3, 23),
    (3, 24),
    -- Period 4: Pre-Algebra
    (4, 25),
    (4, 26),
    (4, 27),
    (4, 28),
    (4, 29),
    (4, 30),
    (4, 1),
    (4, 5),
    -- Period 5: Algebra I
    (5, 3),
    (5, 7),
    (5, 10),
    (5, 12),
    (5, 16),
    (5, 18),
    (5, 21),
    (5, 27),
    -- Period 6: Math Support
    (6, 2),
    (6, 6),
    (6, 11),
    (6, 14),
    (6, 20),
    (6, 24);

-- ============================================
-- LESSON PLANS
-- ============================================
INSERT INTO
    lesson_plans (
        class_id,
        title,
        content,
        lesson_date
    )
VALUES
    -- NOVEMBER 9
    (
        1,
        'Introduction to Fractions',
        'Begin with a 10-minute review of equivalent fractions. Then complete worksheet pages 1-3. Students may work in pairs. Collect worksheets before the end of class.',
        '2026-11-09'
    ),
    (
        2,
        'Solving Linear Equations',
        'Review one-step equations. Introduce two-step equations using examples on the board. Students should complete exercises 1-15 independently.',
        '2026-11-09'
    ),
    (
        3,
        'Ratios and Proportions',
        'Start with the warm-up problems on the board. Review equivalent ratios and introduce proportions. Students should complete practice problems 1-12.',
        '2026-11-09'
    ),
    (
        4,
        'Order of Operations',
        'Review PEMDAS using the examples in the substitute folder. Complete the guided practice as a class, then allow students to begin the independent worksheet.',
        '2026-11-09'
    ),
    (
        5,
        'Graphing Linear Equations',
        'Review slope and y-intercept. Demonstrate how to graph equations in slope-intercept form. Students should complete graphing exercises 1-10.',
        '2026-11-09'
    ),
    (
        6,
        'Multiplication and Division Review',
        'Students should complete the diagnostic warm-up first. Review any problems missed by several students, then work through the practice packet in small groups.',
        '2026-11-09'
    ),
    -- NOVEMBER 10
    (
        1,
        'Adding and Subtracting Fractions',
        'Review common denominators. Work through three examples together. Students should complete the assigned practice problems.',
        '2026-11-10'
    ),
    (
        2,
        'Two-Step Equations Practice',
        'Begin with five warm-up equations. Review common mistakes from yesterday and have students complete the two-step equations worksheet.',
        '2026-11-10'
    ),
    (
        3,
        'Unit Rates',
        'Introduce unit rates using real-world examples. Students may work with a partner on the grocery price comparison activity.',
        '2026-11-10'
    ),
    (
        4,
        'Evaluating Expressions',
        'Review substitution and order of operations. Complete examples 1-4 together and assign problems 5-18 independently.',
        '2026-11-10'
    ),
    (
        5,
        'Slope from Two Points',
        'Review the slope formula and complete examples on the board. Students should work independently on the slope practice sheet.',
        '2026-11-10'
    ),
    (
        6,
        'Fractions Review',
        'Use the fraction manipulatives in the cabinet if needed. Focus on equivalent fractions and finding common denominators.',
        '2026-11-10'
    ),
    -- NOVEMBER 11
    (
        1,
        'Multiplying Fractions',
        'Review simplifying fractions before multiplication. Complete guided examples, then assign worksheet pages 4-5.',
        '2026-11-11'
    ),
    (
        2,
        'Variables on Both Sides',
        'Introduce equations with variables on both sides. Work through examples carefully before students begin independent practice.',
        '2026-11-11'
    ),
    (
        3,
        'Percent Problems',
        'Review converting between fractions, decimals, and percentages. Students should complete the percent word-problem activity.',
        '2026-11-11'
    ),
    (
        4,
        'Combining Like Terms',
        'Review coefficients and like terms. Students should complete the guided notes and then the short practice assignment.',
        '2026-11-11'
    ),
    (
        5,
        'Writing Linear Equations',
        'Students will write equations from graphs and tables. Review slope-intercept form before beginning the activity.',
        '2026-11-11'
    ),
    (
        6,
        'Individual Math Practice',
        'Students should work on their assigned practice folders. Check in individually with students who need help.',
        '2026-11-11'
    ),
    -- NOVEMBER 12
    (
        1,
        'Dividing Fractions',
        'Introduce the keep-change-flip method after reviewing reciprocal fractions. Complete the practice sheet.',
        '2026-11-12'
    ),
    (
        2,
        'Equation Review',
        'Use the review packet to prepare students for Friday''s quiz. Students may work in pairs after the first 15 minutes.',
        '2026-11-12'
    ),
    (
        3,
        'Proportions Review',
        'Complete the proportions review packet. Students may use their notes from earlier in the week.',
        '2026-11-12'
    ),
    (
        4,
        'Distributive Property',
        'Introduce the distributive property using area models. Students should complete practice problems 1-16.',
        '2026-11-12'
    ),
    (
        5,
        'Linear Equations Review',
        'Review graphing, slope, and writing equations. Students should complete the study guide.',
        '2026-11-12'
    ),
    (
        6,
        'Quiz Corrections',
        'Students should complete corrections from their previous quizzes and explain each corrected answer.',
        '2026-11-12'
    ),
    -- NOVEMBER 13
    (
        1,
        'Fractions Review',
        'Review the week''s fraction concepts using the review game. Students should turn in all unfinished worksheets.',
        '2026-11-13'
    ),
    (
        2,
        'Linear Equations Quiz',
        'Students should complete the quiz independently. No notes are allowed. Calculators may be used.',
        '2026-11-13'
    ),
    (
        3,
        'Ratios and Proportions Quiz',
        'Give students five minutes to review before distributing the quiz. Collect all quizzes before dismissal.',
        '2026-11-13'
    ),
    (
        4,
        'Expressions Review',
        'Complete the expressions review activity. Students may work in groups of three.',
        '2026-11-13'
    ),
    (
        5,
        'Linear Functions Quiz',
        'Students should complete the quiz independently. Early finishers may work quietly on missing assignments.',
        '2026-11-13'
    ),
    (
        6,
        'Weekly Check-In',
        'Review student progress from the week. Students should finish missing work and organize their math folders.',
        '2026-11-13'
    );

-- ============================================
-- CLASSROOM NOTES
-- ============================================
INSERT INTO
    classroom_notes (class_id, title, content)
VALUES
    -- Period 1
    (
        1,
        'Classroom Procedures',
        'Students enter quietly and begin the warm-up on the board. Attendance should be taken during the first five minutes.'
    ),
    (
        1,
        'Dismissal Instructions',
        'Students should remain seated until the bell rings. Remind everyone to clean their desks before leaving.'
    ),
    (
        1,
        'Materials',
        'Extra pencils, rulers, and calculators are located in the cabinet beside the whiteboard.'
    ),
    -- Period 2
    (
        2,
        'Classroom Expectations',
        'Students may use calculators when instructed. Group work is allowed only during designated activities.'
    ),
    (
        2,
        'Assignment Collection',
        'Completed assignments should be placed in the blue tray on the front table.'
    ),
    (
        2,
        'Early Finishers',
        'Students who finish early should work on missing assignments or read quietly. Please do not allow students to leave the classroom early.'
    ),
    -- Period 3
    (
        3,
        'Class Routine',
        'Students should begin the daily warm-up immediately after entering. Review the warm-up after approximately seven minutes.'
    ),
    (
        3,
        'Group Work',
        'Students may work with their assigned table groups unless otherwise stated in the lesson plan.'
    ),
    (
        3,
        'Technology',
        'Chromebooks should remain closed unless the lesson plan specifically asks students to use them.'
    ),
    -- Period 4
    (
        4,
        'Classroom Procedures',
        'This class returns from lunch and may take a few minutes to settle down. Begin the warm-up immediately to help students transition.'
    ),
    (
        4,
        'Calculators',
        'Calculators are stored in numbered pockets near the teacher desk. Make sure all calculators are returned before dismissal.'
    ),
    (
        4,
        'Homework',
        'Homework should be written on the board during the final five minutes of class.'
    ),
    -- Period 5
    (
        5,
        'Class Expectations',
        'Students should work independently during the warm-up. Partner work is permitted only when indicated in the lesson plan.'
    ),
    (
        5,
        'Graph Paper',
        'Graph paper is located on the second shelf beside the printer. Students may take additional sheets as needed.'
    ),
    (
        5,
        'End of Class',
        'Please leave the final three minutes for students to write down homework and return classroom materials.'
    ),
    -- Period 6
    (
        6,
        'Small Group Class',
        'This is a smaller support class. Students may be working on different skills and assignments depending on their individual needs.'
    ),
    (
        6,
        'Student Help',
        'Circulate frequently and check student work as they progress. Encourage students to explain their reasoning rather than only giving answers.'
    ),
    (
        6,
        'Missing Work',
        'Students may use the final portion of class to complete missing mathematics assignments from their regular classes.'
    );

-- ============================================
-- SEATING CHARTS
--
-- row_count and column_count define the grid.
--
-- Periods 1-5: 2 rows x 4 columns.
-- Period 6: 2 rows x 3 columns.
--
-- These dimensions preserve all existing
-- seating assignments.
-- ============================================
INSERT INTO
    seating_charts (
        seating_chart_id,
        class_id,
        name,
        row_count,
        column_count
    )
VALUES
    (1, 1, 'Default Seating Chart', 2, 4),
    (2, 2, 'Default Seating Chart', 2, 4),
    (3, 3, 'Default Seating Chart', 2, 4),
    (4, 4, 'Default Seating Chart', 2, 4),
    (5, 5, 'Default Seating Chart', 2, 4),
    (6, 6, 'Default Seating Chart', 2, 3);

-- ============================================
-- SEATING ASSIGNMENTS
--
-- Each student occupies one seat.
-- Empty seats do not require records.
-- ============================================
INSERT INTO
    seating_assignments (
        seating_chart_id,
        student_id,
        row,
        column
    )
VALUES
    -- Period 1
    (1, 1, 1, 1),
    (1, 2, 1, 2),
    (1, 3, 1, 3),
    (1, 4, 1, 4),
    (1, 5, 2, 1),
    (1, 6, 2, 2),
    (1, 7, 2, 3),
    (1, 8, 2, 4),
    -- Period 2
    (2, 9, 1, 1),
    (2, 10, 1, 2),
    (2, 11, 1, 3),
    (2, 12, 1, 4),
    (2, 13, 2, 1),
    (2, 14, 2, 2),
    (2, 15, 2, 3),
    (2, 16, 2, 4),
    -- Period 3
    (3, 17, 1, 1),
    (3, 18, 1, 2),
    (3, 19, 1, 3),
    (3, 20, 1, 4),
    (3, 21, 2, 1),
    (3, 22, 2, 2),
    (3, 23, 2, 3),
    (3, 24, 2, 4),
    -- Period 4
    (4, 25, 1, 1),
    (4, 26, 1, 2),
    (4, 27, 1, 3),
    (4, 28, 1, 4),
    (4, 29, 2, 1),
    (4, 30, 2, 2),
    (4, 1, 2, 3),
    (4, 5, 2, 4),
    -- Period 5
    (5, 3, 1, 1),
    (5, 7, 1, 2),
    (5, 10, 1, 3),
    (5, 12, 1, 4),
    (5, 16, 2, 1),
    (5, 18, 2, 2),
    (5, 21, 2, 3),
    (5, 27, 2, 4),
    -- Period 6
    (6, 2, 1, 1),
    (6, 6, 1, 2),
    (6, 11, 1, 3),
    (6, 14, 2, 1),
    (6, 20, 2, 2),
    (6, 24, 2, 3);

-- ============================================
-- SUBSTITUTE ASSIGNMENTS
--
-- Taylor Brooks (user_id = 3) substitutes
-- for Jordan Lee (user_id = 1).
--
-- November 9 through November 13.
-- ============================================
INSERT INTO
    substitute_assignments (
        assignment_id,
        substitute_id,
        teacher_id,
        start_date,
        end_date
    )
VALUES
    (
        1,
        3,
        1,
        '2026-11-09',
        '2026-11-13'
    );

-- ============================================
-- ASSIGNMENT CLASSES
-- ============================================
INSERT INTO
    assignment_classes (assignment_id, class_id)
VALUES
    (1, 1),
    (1, 2),
    (1, 3),
    (1, 4),
    (1, 5),
    (1, 6);

-- ============================================
-- ACCESS CODES
--
-- Codes are initially unredeemed. A substitute
-- receives classroom access after redemption.
--
-- All timestamps are UTC.
--
-- Code 1: Nov 9, 2026 8:00 AM EST through
--         Nov 13, 2026 4:00 PM EST.
-- Code 2: All of calendar year 2026 in Ann Arbor (EST/EDT).
--         Jan 1, 2026 12:00 AM EST = Jan 1 05:00 UTC.
--         End is exclusive: Jan 1, 2027 05:00 UTC.
-- ============================================
INSERT INTO
    access_codes (
        access_code_id,
        teacher_id,
        code,
        access_starts_at,
        access_ends_at
    )
VALUES
    (
        1,
        1,
        'SUB-DEMO-2026',
        '2026-11-09 13:00:00',
        '2026-11-13 21:00:00'
    ),
    (
        2,
        1,
        'SUB-ALL-2026',
        '2026-01-01 05:00:00',
        '2027-01-01 05:00:00'
    );

-- ============================================
-- ACCESS CODE CLASSES
--
-- Both codes grant access to all six classes
-- after a substitute redeems the code.
-- ============================================
INSERT INTO
    access_code_classes (access_code_id, class_id)
VALUES
    (1, 1),
    (1, 2),
    (1, 3),
    (1, 4),
    (1, 5),
    (1, 6),
    (2, 1),
    (2, 2),
    (2, 3),
    (2, 4),
    (2, 5),
    (2, 6);

-- ============================================
-- REDEMPTION / SUBSTITUTE CLASS MEMBERSHIPS
--
-- None initially.
--
-- Redemption inserts rows into class_members
-- and records redeemed_by and redeemed_at
-- in access_codes.
-- ============================================