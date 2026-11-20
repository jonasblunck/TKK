// ============================================
// STORAGE TESTS
// ============================================

function testStorage() {
    TestRunner.suite('Storage Persistence');
    
    TestRunner.resetStateForTest();
    
    window.renderCalendar = silentRender;
    window.renderInstructorList = silentRender;
    window.showToast = silentShowToast;
    
    state.currentMonth = 5;
    state.currentYear = 2025;
    
    TestRunner.test('saveState stores data in localStorage', () => {
        // Clear localStorage first to ensure clean test
        localStorage.removeItem(STORAGE_KEY);
        TestRunner.resetStateForTest();
        state.currentMonth = 5;
        state.currentYear = 2025;
        
        const instructor = addInstructor('Storage Test', ['beginners'], ['2025-06-05']);
        state.schedule['2025-06-05'] = {
            beginners: { instructorId: instructor.id, description: 'Test' }
        };
        
        saveState();
        
        const saved = localStorage.getItem(STORAGE_KEY);
        TestRunner.assertTrue(saved !== null);
        
        const parsed = JSON.parse(saved);
        // Check that our instructor was saved
        const foundInstructor = parsed.instructors.find(i => i.name === 'Storage Test');
        TestRunner.assertTrue(foundInstructor !== undefined);
        TestRunner.assertTrue(parsed.schedule['2025-06-05'] !== undefined);
    });
    
    TestRunner.test('loadState restores data from localStorage', () => {
        // Clear state first
        TestRunner.resetStateForTest();
        state.deletedDefaultIds = [];
        
        // Mark all defaults as deleted so we only get our test instructor
        const testData = {
            instructors: [{ id: 'test-1', name: 'Loaded Instructor', groups: ['beginners'], availableDates: [], feedbackPoints: 0 }],
            schedule: { '2025-06-10': { beginners: { instructorId: 'test-1', description: 'Loaded' } } },
            cancelledDays: { '2025-06-15': true },
            currentMonth: 5,
            currentYear: 2025,
            classDays: [1, 4, 6],
            deletedDefaultIds: DEFAULT_INSTRUCTORS.map(i => i.id) // Mark all defaults as deleted
        };
        
        localStorage.setItem(STORAGE_KEY, JSON.stringify(testData));
        loadState();
        
        TestRunner.assertEqual(state.instructors.length, 1);
        TestRunner.assertEqual(state.instructors[0].name, 'Loaded Instructor');
        TestRunner.assertTrue(state.schedule['2025-06-10'] !== undefined);
        TestRunner.assertTrue(state.cancelledDays['2025-06-15'] === true);
    });
    
    TestRunner.test('added days save immediately and survive loading with their assignments', () => {
        TestRunner.resetStateForTest();
        addScheduleDay('2025-01-07');
        state.schedule['2025-01-08'] = {
            beginners: { instructorId: 'a', description: 'Extra training' }
        };
        addScheduleDay('2025-01-08');
        state.currentMonth = 1;
        addScheduleDay('2025-02-04');
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        const expectedDays = { '2025-01-07': true, '2025-01-08': true, '2025-02-04': true };
        TestRunner.assertDeepEqual(saved.addedDays, expectedDays);
        TestRunner.resetStateForTest();
        loadState();
        TestRunner.assertDeepEqual(state.addedDays, expectedDays);
        TestRunner.assertTrue(isScheduledDay('2025-01-07'));
        TestRunner.assertEqual(state.schedule['2025-01-08'].beginners.description, 'Extra training');
    });

    TestRunner.test('failed day saves report failure and preserve state for new, cancelled and existing dates', () => {
        TestRunner.resetStateForTest();
        state.addedDays['2025-01-08'] = true;
        state.cancelledDays['2025-01-08'] = true;
        state.schedule['2025-01-08'] = { beginners: { instructorId: 'a', description: 'Preserved' } };
        saveState();
        const saved = localStorage.getItem(STORAGE_KEY);
        const previousState = JSON.stringify({
            addedDays: state.addedDays, cancelledDays: state.cancelledDays, schedule: state.schedule
        });
        const originalSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = () => {
            throw new DOMException('Storage full', 'QuotaExceededError');
        };
        try {
            for (const date of ['2025-01-07', '2025-01-08', '2025-01-06']) {
                TestRunner.assertFalse(addScheduleDay(date), 'Failed save must not report success.');
                TestRunner.assertEqual(JSON.stringify({
                    addedDays: state.addedDays, cancelledDays: state.cancelledDays, schedule: state.schedule
                }), previousState);
                TestRunner.assertEqual(localStorage.getItem(STORAGE_KEY), saved);
            }
        } finally {
            Storage.prototype.setItem = originalSetItem;
        }
        TestRunner.assertTrue(addScheduleDay('2025-01-08'));
        TestRunner.assertEqual(state.cancelledDays['2025-01-08'], undefined);
        TestRunner.resetStateForTest();
        loadState();
        TestRunner.assertTrue(isScheduledDay('2025-01-08'));
        TestRunner.assertEqual(state.schedule['2025-01-08'].beginners.description, 'Preserved');
    });

    TestRunner.test('older saved schedules load without added days', () => {
        state.addedDays = { '2025-01-07': true };
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ schedule: {}, classDays: [1, 4, 6] }));
        loadState();
        TestRunner.assertDeepEqual(state.addedDays, {});
        TestRunner.assertFalse(isScheduledDay('2025-01-07'));
    });

    TestRunner.test('loadState handles empty localStorage', () => {
        localStorage.removeItem('tkkState');
        
        // Should not throw
        let errorThrown = false;
        try {
            loadState();
        } catch (e) {
            errorThrown = true;
        }
        
        TestRunner.assertTrue(!errorThrown);
    });
    
    TestRunner.test('loadState handles corrupted data', () => {
        localStorage.setItem('tkkState', 'not-valid-json{');
        
        let errorThrown = false;
        try {
            loadState();
        } catch (e) {
            errorThrown = true;
        }
        
        // Should not throw - should handle gracefully
        TestRunner.assertTrue(!errorThrown);
    });
    
    TestRunner.test('loadState handles partial data', () => {
        localStorage.setItem('tkkState', JSON.stringify({ instructors: [] }));
        
        loadState();
        
        // Should have defaults for missing properties
        TestRunner.assertTrue(state.schedule !== undefined);
        TestRunner.assertTrue(state.cancelledDays !== undefined);
    });
    
    window.renderCalendar = originalRenderCalendar;
    window.renderInstructorList = originalRenderInstructorList;
    window.showToast = originalShowToast;
}
