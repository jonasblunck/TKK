 // ============================================
// EXPORT FUNCTIONALITY TESTS
// ============================================

function testExportFunctionality() {
    TestRunner.suite('Export Functionality');
    
    TestRunner.resetStateForTest();
    
    window.renderCalendar = silentRender;
    window.renderInstructorList = silentRender;
    window.showToast = silentShowToast;
    
    state.currentMonth = 0;
    state.currentYear = 2025;
    
    TestRunner.test('prepareCalendarForExport hides surplus indicators', () => {
        // Create mock calendar container
        const mockCalendar = document.createElement('div');
        mockCalendar.id = 'test-calendar';
        mockCalendar.innerHTML = `
            <div class="surplus-indicator">👥 2</div>
            <div class="day-cell">Day content</div>
        `;
        document.body.appendChild(mockCalendar);
        
        const restore = prepareCalendarForExport({ includeFeedback: true });
        
        const indicator = mockCalendar.querySelector('.surplus-indicator');
        TestRunner.assertEqual(indicator.style.display, 'none');
        
        restore();
        document.body.removeChild(mockCalendar);
    });
    
    TestRunner.test('prepareCalendarForExport hides feedback points when option is false', () => {
        const mockCalendar = document.createElement('div');
        mockCalendar.id = 'test-calendar-fb';
        mockCalendar.innerHTML = `
            <div class="cell-feedback">⭐ 3</div>
            <div class="instructor-name">Test Instructor</div>
        `;
        document.body.appendChild(mockCalendar);
        
        const restore = prepareCalendarForExport({ includeFeedback: false });
        
        const feedbackPoints = mockCalendar.querySelector('.cell-feedback');
        TestRunner.assertEqual(feedbackPoints.style.display, 'none');
        
        restore();
        document.body.removeChild(mockCalendar);
    });
    
    TestRunner.test('prepareCalendarForExport shows feedback points when option is true', () => {
        const mockCalendar = document.createElement('div');
        mockCalendar.id = 'test-calendar-fb-show';
        mockCalendar.innerHTML = `
            <div class="cell-feedback">⭐ 3</div>
            <div class="instructor-name">Test Instructor</div>
        `;
        document.body.appendChild(mockCalendar);
        
        const restore = prepareCalendarForExport({ includeFeedback: true });
        
        const feedbackPoints = mockCalendar.querySelector('.cell-feedback');
        // When showing, display should not be 'none'
        TestRunner.assertTrue(feedbackPoints.style.display !== 'none');
        
        restore();
        document.body.removeChild(mockCalendar);
    });
    
    TestRunner.test('prepareCalendarForExport always hides surplus regardless of feedback option', () => {
        const mockCalendar = document.createElement('div');
        mockCalendar.id = 'test-calendar-surplus';
        mockCalendar.innerHTML = `
            <div class="surplus-indicator">👥 5</div>
        `;
        document.body.appendChild(mockCalendar);
        
        // Even with includeFeedback=true, surplus should be hidden
        const restore = prepareCalendarForExport({ includeFeedback: true });
        
        const indicator = mockCalendar.querySelector('.surplus-indicator');
        TestRunner.assertEqual(indicator.style.display, 'none');
        
        restore();
        document.body.removeChild(mockCalendar);
    });
    
    TestRunner.test('export handles calendar with no special elements', () => {
        const mockCalendar = document.createElement('div');
        mockCalendar.id = 'test-calendar-plain';
        mockCalendar.innerHTML = `
            <div class="day-cell">Just a day</div>
        `;
        document.body.appendChild(mockCalendar);
        
        // Should not throw
        let errorThrown = false;
        try {
            const restore = prepareCalendarForExport({ includeFeedback: false });
            restore();
        } catch (e) {
            errorThrown = true;
        }
        
        TestRunner.assertTrue(!errorThrown);
        
        document.body.removeChild(mockCalendar);
    });
    
    TestRunner.test('export handles multiple surplus indicators', () => {
        const mockCalendar = document.createElement('div');
        mockCalendar.id = 'test-calendar-multi';
        mockCalendar.innerHTML = `
            <div class="day-cell">
                <div class="surplus-indicator">👥 2</div>
            </div>
            <div class="day-cell">
                <div class="surplus-indicator">👥 3</div>
            </div>
            <div class="day-cell">
                <div class="surplus-indicator">👥 1</div>
            </div>
        `;
        document.body.appendChild(mockCalendar);
        
        const restore = prepareCalendarForExport({ includeFeedback: true });
        
        const indicators = mockCalendar.querySelectorAll('.surplus-indicator');
        indicators.forEach(indicator => {
            TestRunner.assertEqual(indicator.style.display, 'none');
        });
        
        restore();
        document.body.removeChild(mockCalendar);
    });
    
    TestRunner.test('export handles multiple feedback points', () => {
        const mockCalendar = document.createElement('div');
        mockCalendar.id = 'test-calendar-multi-fb';
        mockCalendar.innerHTML = `
            <div class="slot"><span class="cell-feedback">⭐ 1</span></div>
            <div class="slot"><span class="cell-feedback">⭐ 2</span></div>
            <div class="slot"><span class="cell-feedback">⭐ 3</span></div>
        `;
        document.body.appendChild(mockCalendar);
        
        const restore = prepareCalendarForExport({ includeFeedback: false });
        
        const feedbackPoints = mockCalendar.querySelectorAll('.cell-feedback');
        feedbackPoints.forEach(fp => {
            TestRunner.assertEqual(fp.style.display, 'none');
        });
        
        restore();
        document.body.removeChild(mockCalendar);
    });
    
    TestRunner.test('export preserves other calendar content', () => {
        const mockCalendar = document.createElement('div');
        mockCalendar.id = 'test-calendar-preserve';
        mockCalendar.innerHTML = `
            <div class="instructor-name">John Doe</div>
            <div class="surplus-indicator">👥 2</div>
            <div class="day-number">15</div>
        `;
        document.body.appendChild(mockCalendar);
        
        const restore = prepareCalendarForExport({ includeFeedback: false });
        
        // Other elements should be unchanged
        const name = mockCalendar.querySelector('.instructor-name');
        const dayNum = mockCalendar.querySelector('.day-number');
        
        TestRunner.assertEqual(name.textContent, 'John Doe');
        TestRunner.assertEqual(dayNum.textContent, '15');
        
        restore();
        document.body.removeChild(mockCalendar);
    });
    
    TestRunner.test('computeExportScale uses target scale for small grids', () => {
        TestRunner.assertEqual(computeExportScale(1000, 1000, 'Chrome Safari'), 4);
    });
    
    TestRunner.test('computeExportScale caps scale to Safari pixel budget', () => {
        const safariUA = 'Mozilla/5.0 (Macintosh) AppleWebKit/605 Version/17.0 Safari/605';
        const scale = computeExportScale(1400, 2600, safariUA);
        TestRunner.assertTrue(scale < 3 && scale >= 1);
        TestRunner.assertTrue(1400 * scale * 2600 * scale <= 16000000 + 1);
    });
    
    TestRunner.test('buildScheduleTable builds inline-styled table with class days only', () => {
        TestRunner.resetStateForTest();
        state.currentMonth = 0;
        state.currentYear = 2025;
        state.classDays = [1];
        state.cancelledDays = { '2025-01-13': true };
        state.instructors = [
            { id: 'a', name: 'Anna <b>', groups: [], availableDates: [] },
            { id: 'b', name: 'Bo', groups: [], availableDates: [] }
        ];
        state.schedule['2025-01-06'] = {
            beginners: { instructorId: 'a', description: 'Kata & kihon', feedbackPoints: 'Lower stance', assistants: ['b'] },
            kids: { instructorId: null, description: '', feedbackPoints: '', assistants: [] },
            redGreen: { instructorId: null, description: '', feedbackPoints: '', assistants: [] },
            blueBlack: { instructorId: null, description: '', feedbackPoints: '', assistants: [] },
            merges: ['beg-kids']
        };
        
        const withFeedback = buildScheduleTable({ includeFeedback: true });
        TestRunner.assertEqual(withFeedback.rows, 3); // Jan 6, 20, 27 (13th cancelled)
        TestRunner.assertTrue(withFeedback.html.includes('colspan="2"'));
        TestRunner.assertTrue(withFeedback.html.includes('Anna &lt;b&gt;'));
        TestRunner.assertTrue(withFeedback.html.includes('Kata &amp; kihon'));
        TestRunner.assertTrue(withFeedback.html.includes('Lower stance'));
        TestRunner.assertTrue(withFeedback.html.includes('+ Bo'));
        TestRunner.assertTrue(!withFeedback.html.includes('class='));
        TestRunner.assertTrue(withFeedback.text.includes('Mon 6'));
        TestRunner.assertTrue(!withFeedback.text.includes('Mon 13'));
        
        const withoutFeedback = buildScheduleTable({ includeFeedback: false });
        TestRunner.assertTrue(!withoutFeedback.html.includes('Lower stance'));
    });
    
    TestRunner.test('buildScheduleTable includes added days and excludes cancelled added days', () => {
        TestRunner.resetStateForTest();
        state.classDays = [1];
        state.addedDays = { '2025-01-07': true, '2025-01-08': true };
        state.cancelledDays = { '2025-01-08': true };
        const table = buildScheduleTable();
        TestRunner.assertEqual(table.rows, 5);
        TestRunner.assertTrue(table.html.includes('Tue 7'));
        TestRunner.assertTrue(table.text.includes('Tue 7'));
        TestRunner.assertFalse(table.text.includes('Wed 8'));
        TestRunner.assertFalse(table.text.includes('Tue 14'));
    });

    TestRunner.test('buildScheduleTable labels merged classes and skips the merged-away column', () => {
        TestRunner.resetStateForTest();
        state.currentMonth = 0; // January uses the four December groups
        state.currentYear = 2025;
        state.classDays = [1];
        state.cancelledDays = {};
        state.instructors = [{ id: 'a', name: 'Anna', groups: [], availableDates: [] }];
        state.schedule['2025-01-06'] = {
            beginners: { instructorId: 'a', description: '', feedbackPoints: '', assistants: [] },
            kids: { instructorId: null, description: '', feedbackPoints: '', assistants: [] },
            redGreen: { instructorId: null, description: '', feedbackPoints: '', assistants: [] },
            blueBlack: { instructorId: null, description: '', feedbackPoints: '', assistants: [] },
            merges: ['all']
        };
        
        const { html, text } = buildScheduleTable({ includeFeedback: true });
        TestRunner.assertTrue(html.includes('colspan="4"'));
        TestRunner.assertTrue(html.includes('All Levels'));
        // Date + 1 merged cell on Jan 6: exactly 2 cells in that row
        const row = html.split('<tr>').find(r => r.includes('Mon 6'));
        TestRunner.assertEqual((row.match(/<td/g) || []).length, 2);
        // Plain text keeps columns aligned (4 group columns + date = 5 tab-separated cells)
        const textRow = text.split('\n').find(r => r.startsWith('Mon 6'));
        TestRunner.assertEqual(textRow.split('\t').length, 5);
    });
    
    TestRunner.test('buildScheduleTable handles August groups and partial merges', () => {
        TestRunner.resetStateForTest();
        state.currentMonth = 8; // September: beginners / kids / redGreen / blueBlack
        state.currentYear = 2025;
        state.classDays = [1];
        state.cancelledDays = {};
        state.instructors = [{ id: 'a', name: 'Anna', groups: [], availableDates: [] }];
        state.schedule['2025-09-01'] = {
            beginners: { instructorId: 'a', description: '', feedbackPoints: '', assistants: [] },
            kids: { instructorId: null, description: '', feedbackPoints: '', assistants: [] },
            redGreen: { instructorId: null, description: '', feedbackPoints: '', assistants: [] },
            blueBlack: { instructorId: null, description: '', feedbackPoints: '', assistants: [] },
            merges: ['beg-kids', 'rg-bb']
        };
        
        const { html } = buildScheduleTable({ includeFeedback: true });
        TestRunner.assertTrue(html.includes('Beginners + Kids'));
        TestRunner.assertTrue(html.includes('Red - Green + Blue - Black'));
        TestRunner.assertEqual((html.match(/colspan="2"/g) || []).length, 2);
        const row = html.split('<tr>').find(r => r.includes('Mon 1'));
        TestRunner.assertEqual((row.match(/<td/g) || []).length, 3); // date + 2 merged cells
    });
    
    TestRunner.test('buildScheduleTable sizes columns as percentages so it fits the page', () => {
        TestRunner.resetStateForTest();
        state.currentMonth = 8;
        state.currentYear = 2025;
        const { html } = buildScheduleTable();
        TestRunner.assertTrue(html.includes('width="100%"'));
        const widths = [...html.matchAll(/<th width="(\d+)%"/g)].map(m => Number(m[1]));
        TestRunner.assertEqual(widths.length, 5); // Date + 4 groups
        TestRunner.assertTrue(widths.reduce((a, b) => a + b, 0) <= 100);
    });
    
    TestRunner.test('buildScheduleTable shows a dash for unassigned slots and omits cancelled-only months cleanly', () => {
        TestRunner.resetStateForTest();
        state.currentMonth = 0;
        state.currentYear = 2025;
        state.classDays = [1];
        state.schedule = {};
        state.cancelledDays = { '2025-01-06': true, '2025-01-13': true, '2025-01-20': true, '2025-01-27': true };
        let result = buildScheduleTable();
        TestRunner.assertEqual(result.rows, 0);
        TestRunner.assertTrue(result.html.includes('<table'));
        
        state.cancelledDays = {};
        result = buildScheduleTable();
        TestRunner.assertEqual(result.rows, 4);
        TestRunner.assertTrue(result.html.includes('<div style="font-weight:bold;">-</div>'));
    });
    
    TestRunner.test('writeHtmlToClipboard uses the Clipboard API with html and plain text', async () => {
        const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
        const originalItem = window.ClipboardItem;
        let written = null;
        window.ClipboardItem = function (data) { this.data = data; };
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: { write: async (items) => { written = items; } }
        });
        
        try {
            const ok = await writeHtmlToClipboard('<table></table>', 'plain');
            TestRunner.assertTrue(ok);
            TestRunner.assertTrue('text/html' in written[0].data);
            TestRunner.assertTrue('text/plain' in written[0].data);
        } finally {
            window.ClipboardItem = originalItem;
            if (originalClipboard) {
                Object.defineProperty(navigator, 'clipboard', originalClipboard);
            } else {
                delete navigator.clipboard;
            }
        }
    });
    
    window.renderCalendar = originalRenderCalendar;
    window.renderInstructorList = originalRenderInstructorList;
    window.showToast = originalShowToast;
}
