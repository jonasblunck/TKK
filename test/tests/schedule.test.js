// ============================================
// SCHEDULE TESTS (Cancel/Restore, Clear)
// ============================================

function testAddScheduleDay() {
    TestRunner.suite('Add Schedule Day');
    window.renderCalendar = silentRender;
    window.showToast = silentShowToast;

    TestRunner.test('picker lists every day including recurring, added and cancelled dates', () => {
        TestRunner.resetStateForTest();
        state.cancelledDays['2025-01-06'] = true;
        state.addedDays['2025-01-07'] = true;
        const dates = getScheduleDaysForMonth();
        TestRunner.assertEqual(dates.length, 31);
        TestRunner.assertTrue(dates.includes('2025-01-07'));
        TestRunner.assertTrue(dates.includes('2025-01-06'));
        TestRunner.assertTrue(dates.includes('2025-01-09'));
        TestRunner.assertEqual(dates[0], '2025-01-01');
        TestRunner.assertEqual(dates[30], '2025-01-31');
        state.showAllDays = true;
        TestRunner.assertDeepEqual(getScheduleDaysForMonth(), dates);
    });

    TestRunner.test('adding a date preserves assignments and recurring weekdays', () => {
        TestRunner.resetStateForTest();
        state.schedule['2025-01-07'] = { beginners: { instructorId: 'a', description: 'Kata' } };
        TestRunner.assertTrue(addScheduleDay('2025-01-07'));
        TestRunner.assertTrue(isScheduledDay('2025-01-07'));
        TestRunner.assertFalse(isScheduledDay('2025-01-08'));
        TestRunner.assertDeepEqual(state.classDays, [1, 4, 6]);
        TestRunner.assertEqual(state.schedule['2025-01-07'].beginners.description, 'Kata');
        TestRunner.assertTrue(getScheduleDaysForMonth().includes('2025-01-07'));
    });

    TestRunner.test('adding a cancelled date restores it and supports cancellation again', () => {
        TestRunner.resetStateForTest();
        state.cancelledDays['2025-01-07'] = true;
        TestRunner.assertTrue(addScheduleDay('2025-01-07'));
        TestRunner.assertEqual(state.cancelledDays['2025-01-07'], undefined);
        cancelDay('2025-01-07');
        TestRunner.assertFalse(isScheduledDay('2025-01-07'));
        restoreDay('2025-01-07');
        TestRunner.assertTrue(isScheduledDay('2025-01-07'));
    });

    TestRunner.test('adding existing dates is idempotent and preserves their assignments', () => {
        TestRunner.resetStateForTest();
        state.schedule['2025-01-06'] = { beginners: { instructorId: 'a', description: 'Existing' } };
        TestRunner.assertTrue(addScheduleDay('2025-01-06'));
        TestRunner.assertTrue(addScheduleDay('2025-01-06'));
        TestRunner.assertDeepEqual(state.addedDays, { '2025-01-06': true });
        TestRunner.assertEqual(state.schedule['2025-01-06'].beginners.description, 'Existing');
        TestRunner.assertTrue(isScheduledDay('2025-01-06'));
    });

    TestRunner.test('invalid and out-of-month dates are rejected without saving', () => {
        TestRunner.resetStateForTest();
        addScheduleDay('2025-01-07');
        const saved = localStorage.getItem(STORAGE_KEY);
        for (const date of ['2025-01-32', '2025-02-04', '', 'invalid']) {
            TestRunner.assertFalse(addScheduleDay(date));
        }
        TestRunner.assertEqual(localStorage.getItem(STORAGE_KEY), saved);
        TestRunner.assertDeepEqual(state.addedDays, { '2025-01-07': true });
    });

    TestRunner.test('picker respects leap years and still lists a fully scheduled month', () => {
        TestRunner.resetStateForTest();
        state.currentYear = 2024;
        state.currentMonth = 1;
        state.classDays = [];
        TestRunner.assertEqual(getScheduleDaysForMonth().length, 29);
        TestRunner.assertTrue(addScheduleDay('2024-02-29'));
        state.classDays = [0, 1, 2, 3, 4, 5, 6];
        TestRunner.assertEqual(getScheduleDaysForMonth().length, 29);
        state.currentYear = 2025;
        TestRunner.assertEqual(getScheduleDaysForMonth().length, 28);
        TestRunner.assertFalse(addScheduleDay('2025-02-29'));
    });

    TestRunner.test('generation and statistics include added days but not cancelled added days', () => {
        TestRunner.resetStateForTest();
        state.classDays = [];
        addScheduleDay('2025-01-07');
        addScheduleDay('2025-01-08');
        state.cancelledDays['2025-01-08'] = true;
        state.instructors = [{
            id: 'a', name: 'Test', groups: ['beginners'],
            availableDates: ['2025-01-07', '2025-01-08']
        }];
        autoGenerateSchedule();
        TestRunner.assertEqual(state.schedule['2025-01-07'].beginners.instructorId, 'a');
        TestRunner.assertNull(state.schedule['2025-01-08'].beginners.instructorId);
        const stats = calculateStats();
        TestRunner.assertEqual(stats.daysInMonth, 1);
        TestRunner.assertEqual(stats.totalAssignments, 1);
        TestRunner.assertEqual(stats.unassignedSlots, 2);
    });

    window.renderCalendar = originalRenderCalendar;
    window.showToast = originalShowToast;
}

function testCancelRestoreDay() {
    TestRunner.suite('Cancel/Restore Day');
    
    TestRunner.resetStateForTest();
    
    window.renderCalendar = silentRender;
    window.showToast = silentShowToast;
    
    TestRunner.test('cancelDay adds date to cancelledDays', () => {
        cancelDay('2025-01-06');
        TestRunner.assertTrue(state.cancelledDays['2025-01-06']);
    });
    
    TestRunner.test('restoreDay removes date from cancelledDays', () => {
        restoreDay('2025-01-06');
        TestRunner.assertEqual(state.cancelledDays['2025-01-06'], undefined);
    });
    
    TestRunner.test('multiple days can be cancelled', () => {
        cancelDay('2025-01-06');
        cancelDay('2025-01-09');
        cancelDay('2025-01-11');
        TestRunner.assertTrue(state.cancelledDays['2025-01-06']);
        TestRunner.assertTrue(state.cancelledDays['2025-01-09']);
        TestRunner.assertTrue(state.cancelledDays['2025-01-11']);
    });
    
    window.renderCalendar = originalRenderCalendar;
    window.showToast = originalShowToast;
}

function testClearSchedule() {
    TestRunner.suite('Clear Schedule');
    
    TestRunner.resetStateForTest();
    
    window.renderCalendar = silentRender;
    window.renderInstructorList = silentRender;
    window.showToast = silentShowToast;
    
    // Setup: Add data to January 2025
    state.currentMonth = 0;
    state.currentYear = 2025;
    
    // Add some schedule data
    state.schedule['2025-01-06'] = {
        beginners: { instructorId: 'test-1', description: 'Test focus' },
        children: { instructorId: 'test-2', description: '' },
        adults: { instructorId: null, description: '' },
        merges: ['beg-chi']
    };
    state.schedule['2025-01-09'] = {
        beginners: { instructorId: 'test-3', description: '' },
        children: { instructorId: null, description: '' },
        adults: { instructorId: 'test-4', description: 'Sparring' },
        merges: []
    };
    
    // Cancel a day
    state.cancelledDays['2025-01-11'] = true;
    state.cancelledDays['2025-01-13'] = true;
    
    // Keep data in another month (should not be affected)
    state.schedule['2025-02-03'] = {
        beginners: { instructorId: 'other-month', description: 'February data' },
        children: { instructorId: null, description: '' },
        adults: { instructorId: null, description: '' }
    };
    state.cancelledDays['2025-02-05'] = true;
    state.addedDays['2025-01-07'] = true;
    state.addedDays['2025-02-04'] = true;
    
    TestRunner.test('clearSchedule removes schedule data for current month', () => {
        clearSchedule();
        TestRunner.assertEqual(state.schedule['2025-01-06'], undefined);
        TestRunner.assertEqual(state.schedule['2025-01-09'], undefined);
    });
    
    TestRunner.test('clearSchedule restores cancelled days for current month', () => {
        TestRunner.assertEqual(state.cancelledDays['2025-01-11'], undefined);
        TestRunner.assertEqual(state.cancelledDays['2025-01-13'], undefined);
    });
    
    TestRunner.test('clearSchedule preserves other month data', () => {
        TestRunner.assertNotNull(state.schedule['2025-02-03']);
        TestRunner.assertEqual(state.schedule['2025-02-03'].beginners.instructorId, 'other-month');
    });
    
    TestRunner.test('clearSchedule preserves other month cancelled days', () => {
        TestRunner.assertTrue(state.cancelledDays['2025-02-05']);
    });

    TestRunner.test('clearSchedule removes and saves added days for this month only', () => {
        TestRunner.assertDeepEqual(state.addedDays, { '2025-02-04': true });
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        TestRunner.assertDeepEqual(saved.addedDays, { '2025-02-04': true });
    });
    
    TestRunner.test('createDummySchedule adds instructors and fills class days', () => {
        TestRunner.resetStateForTest();
        state.currentMonth = 0;
        state.currentYear = 2025;
        state.classDays = [1, 4];
        state.cancelledDays = { '2025-01-06': true };
        const before = state.instructors.length;
        
        const result = createDummySchedule();
        
        TestRunner.assertEqual(state.instructors.length, before + result.instructorsAdded);
        TestRunner.assertTrue(result.instructorsAdded > 0);
        TestRunner.assertEqual(state.schedule['2025-01-06'], undefined);
        const slot = state.schedule['2025-01-09'].beginners;
        TestRunner.assertNotNull(getInstructorById(slot.instructorId));
        TestRunner.assertTrue(slot.description.length > 0);
        TestRunner.assertEqual(state.schedule['2025-01-07'], undefined);
    });
    
    window.renderCalendar = originalRenderCalendar;
    window.renderInstructorList = originalRenderInstructorList;
    window.showToast = originalShowToast;
}
