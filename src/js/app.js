// ============================================
// APP INITIALIZATION & EVENT LISTENERS
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    // Check for shared state in URL first (takes priority over localStorage)
    const loadedFromUrl = loadStateFromUrl();
    
    // If no shared state in URL, load from localStorage
    if (!loadedFromUrl) {
        loadState();
    } else {
        showToast('Loaded shared schedule!', 'success');
    }
    
    // Initial render (skip instructor list in view-only mode)
    if (typeof isViewOnlyMode === 'undefined' || !isViewOnlyMode) {
        renderInstructorList();
    }
    renderCalendar();
    
    // In view-only mode, convert calendar to a static image for easy mobile viewing
    if (typeof isViewOnlyMode !== 'undefined' && isViewOnlyMode) {
        renderViewOnlyAsImage();
    }
    
    // Actions dropdown toggle
    const actionsDropdown = document.getElementById('btnActionsDropdown');
    const actionsMenu = document.getElementById('actionsMenu');
    
    actionsDropdown.addEventListener('click', (e) => {
        e.stopPropagation();
        actionsMenu.classList.toggle('active');
    });
    
    // Close dropdown when clicking outside
    document.addEventListener('click', () => {
        actionsMenu.classList.remove('active');
    });
    
    // Prevent dropdown from closing when clicking inside menu
    actionsMenu.addEventListener('click', (e) => {
        // Only keep open for checkbox toggle, close for buttons
        if (e.target.type !== 'checkbox') {
            actionsMenu.classList.remove('active');
        }
    });
    
    // Add instructor buttons
    document.getElementById('btnAddInstructor').addEventListener('click', openAddInstructorModal);
    document.getElementById('btnAddFirstInstructor')?.addEventListener('click', openAddInstructorModal);
    
    // Modal controls
    document.getElementById('btnCancelModal').addEventListener('click', closeModal);
    document.getElementById('instructorModal').addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-overlay')) closeModal();
    });
    
    // Form submission
    document.getElementById('instructorForm').addEventListener('submit', (e) => {
        e.preventDefault();
        
        const name = document.getElementById('instructorName').value.trim();
        const groups = Array.from(document.querySelectorAll('input[name="groups"]:checked'))
            .map(cb => cb.value);
        const availableDates = state.selectedDates;
        
        if (!name) {
            showToast('Please enter a name', 'error');
            return;
        }
        
        if (groups.length === 0) {
            showToast('Please select at least one group', 'error');
            return;
        }
        
        if (availableDates.length === 0) {
            showToast('Please select at least one available date', 'error');
            return;
        }
        
        if (state.editingInstructorId) {
            updateInstructor(state.editingInstructorId, name, groups, availableDates);
            showToast('Instructor updated', 'success');
        } else {
            addInstructor(name, groups, availableDates);
            showToast('Instructor added', 'success');
        }
        
        closeModal();
    });
    
    // Date picker navigation
    document.getElementById('btnDatePickerPrev').addEventListener('click', () => {
        state.datePickerMonth--;
        if (state.datePickerMonth < 0) {
            state.datePickerMonth = 11;
            state.datePickerYear--;
        }
        renderDatePicker();
    });
    
    document.getElementById('btnDatePickerNext').addEventListener('click', () => {
        state.datePickerMonth++;
        if (state.datePickerMonth > 11) {
            state.datePickerMonth = 0;
            state.datePickerYear++;
        }
        renderDatePicker();
    });
    
    // Calendar navigation
    document.getElementById('btnPrevMonth').addEventListener('click', () => {
        state.currentMonth--;
        if (state.currentMonth < 0) {
            state.currentMonth = 11;
            state.currentYear--;
        }
        renderCalendar();
        renderInstructorList();
    });
    
    document.getElementById('btnNextMonth').addEventListener('click', () => {
        state.currentMonth++;
        if (state.currentMonth > 11) {
            state.currentMonth = 0;
            state.currentYear++;
        }
        renderCalendar();
        renderInstructorList();
    });
    
    // Auto-generate schedule
    document.getElementById('btnAutoGenerate').addEventListener('click', () => {
        if (state.instructors.length === 0) {
            showToast('Add some instructors first', 'error');
            return;
        }
        autoGenerateSchedule();
    });
    
    // Create dummy schedule (test data)
    document.getElementById('btnDummySchedule').addEventListener('click', () => {
        if (confirm(`Fill ${MONTH_NAMES[state.currentMonth]} ${state.currentYear} with random test instructors and focus?\n\nThis overwrites existing assignments for this month (not saved until you click Save).`)) {
            const { instructorsAdded, daysFilled } = createDummySchedule();
            showToast(`Dummy schedule created (${instructorsAdded} instructors, ${daysFilled} days)`, 'success');
        }
    });
    
    // Clear schedule
    document.getElementById('btnClearSchedule').addEventListener('click', () => {
        if (confirm(`Clear all data for ${MONTH_NAMES[state.currentMonth]} ${state.currentYear}?\n\nThis will remove all instructor assignments, class descriptions, added days, and restore cancelled days.`)) {
            clearSchedule();
        }
    });
    
    // Export schedule as image
    document.getElementById('btnExport').addEventListener('click', exportScheduleAsImage);
    document.getElementById('btnCopyTable').addEventListener('click', copyScheduleAsTable);
    document.getElementById('btnExportYes').addEventListener('click', handleExportWithFeedback);
    document.getElementById('btnExportNo').addEventListener('click', handleExportWithoutFeedback);
    document.getElementById('exportModal').addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-overlay')) {
            document.getElementById('exportModal').classList.remove('active');
        }
    });
    
    // Save state
    document.getElementById('btnSave').addEventListener('click', saveState);
    
    // Stats modal
    document.getElementById('btnStats').addEventListener('click', openStatsModal);
    document.getElementById('btnCloseStats').addEventListener('click', closeStatsModal);
    document.getElementById('statsModal').addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-overlay')) closeStatsModal();
    });
    
    // Help modal
    document.getElementById('btnHelp').addEventListener('click', openHelpModal);
    document.getElementById('btnCloseHelp').addEventListener('click', closeHelpModal);
    document.getElementById('helpModal').addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-overlay')) closeHelpModal();
    });
    
    // Assistant action modal
    document.getElementById('btnReplaceInstructor').addEventListener('click', handleReplaceInstructor);
    document.getElementById('btnAddAssistant').addEventListener('click', handleAddAssistant);
    document.getElementById('btnCancelAssistant').addEventListener('click', hideAssistantModal);
    document.getElementById('assistantModal').addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-overlay')) hideAssistantModal();
    });
    
    // Share modal
    document.getElementById('btnShare').addEventListener('click', openShareModal);
    document.getElementById('btnCloseShare').addEventListener('click', closeShareModal);
    document.getElementById('btnShortenUrl').addEventListener('click', handleShortenUrl);
    document.getElementById('btnCopyLongUrl').addEventListener('click', handleCopyLongUrl);
    document.getElementById('btnCopyShortUrl').addEventListener('click', handleCopyShortUrl);
    document.getElementById('shareModal').addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-overlay')) closeShareModal();
    });
    
    // Class days configuration
    document.getElementById('btnConfigDays').addEventListener('click', openClassDaysModal);
    document.getElementById('btnCancelClassDays').addEventListener('click', closeClassDaysModal);
    document.getElementById('btnSaveClassDays').addEventListener('click', saveClassDays);
    document.getElementById('classDaysModal').addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-overlay')) closeClassDaysModal();
    });
    
    document.getElementById('btnAddDay').addEventListener('click', openAddDayModal);
    document.getElementById('btnCancelAddDay').addEventListener('click', closeAddDayModal);
    document.getElementById('addDayModal').addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-overlay')) closeAddDayModal();
    });
    document.getElementById('addDayForm').addEventListener('submit', (e) => {
        e.preventDefault();
        if (addScheduleDay(document.getElementById('scheduleDay').value)) {
            closeAddDayModal();
        }
    });

    // Show all days toggle
    document.getElementById('toggleAllDays').addEventListener('change', (e) => {
        state.showAllDays = e.target.checked;
        renderCalendar();
    });
    
    // Description modal
    document.getElementById('btnCancelDescription').addEventListener('click', closeDescriptionModal);
    document.getElementById('descriptionModal').addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-overlay')) closeDescriptionModal();
    });
    
    document.getElementById('descriptionForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const description = document.getElementById('classDescription').value.trim();
        const feedbackPoints = document.getElementById('feedbackPoints').value.trim();
        setClassDescription(state.editingDescriptionDate, state.editingDescriptionGroup, description, feedbackPoints);

        // Handle merge options: selected group can merge with groups to its right
        const group = state.editingDescriptionGroup;
        const dateStr = state.editingDescriptionDate;
        const mergeCheck1 = document.getElementById('mergeCheck1');
        const mergeCheck2 = document.getElementById('mergeCheck2');

        let mergedGroups = [];
        if (mergeCheck2.checked && mergeCheck2.value) {
            mergedGroups = mergeCheck2.value.split(',').map(v => v.trim()).filter(Boolean);
        } else if (mergeCheck1.checked && mergeCheck1.value) {
            mergedGroups = [mergeCheck1.value];
        }

        setMergedGroupsForPrimary(dateStr, group, mergedGroups);
        
        showToast('Class details saved', 'success');
        closeDescriptionModal();
    });
});
