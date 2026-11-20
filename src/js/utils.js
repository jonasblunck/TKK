// ============================================
// UTILITY FUNCTIONS
// ============================================

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function formatDate(year, month, day) {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year, month) {
    return new Date(year, month, 1).getDay();
}

function isScheduledDay(dateStr) {
    const [year, month, day] = dateStr.split('-').map(Number);
    const dayOfWeek = new Date(year, month - 1, day).getDay();
    return !state.cancelledDays[dateStr] &&
        (state.classDays.includes(dayOfWeek) || !!state.addedDays[dateStr]);
}

function getScheduleDaysForMonth() {
    const dates = [];
    for (let day = 1; day <= getDaysInMonth(state.currentYear, state.currentMonth); day++) {
        const dateStr = formatDate(state.currentYear, state.currentMonth, day);
        dates.push(dateStr);
    }
    return dates;
}

let toastTimer = null;

function showToast(message, type = 'success', durationMs = 3000) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} active`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove('active');
    }, durationMs);
}

const EXPORT_TARGET_SCALE = 4;
const EXPORT_MAX_DIMENSION = 16384;
const EXPORT_MAX_PIXELS_SAFARI = 16000000; // Safari silently degrades canvases above ~16.7M px
const EXPORT_MAX_PIXELS_DEFAULT = 64000000;

/**
 * Pick the highest html2canvas scale (up to EXPORT_TARGET_SCALE) whose canvas
 * stays within browser canvas limits, so the image is never silently downscaled.
 * @param {number} width - Element width in CSS px
 * @param {number} height - Element height in CSS px
 * @param {string} [userAgent] - Override for testing
 * @returns {number} Scale factor
 */
function computeExportScale(width, height, userAgent = navigator.userAgent) {
    if (!width || !height) return EXPORT_TARGET_SCALE;
    const isSafari = /Safari/.test(userAgent) && !/Chrome|Chromium|Edg|Android/.test(userAgent);
    const maxPixels = isSafari ? EXPORT_MAX_PIXELS_SAFARI : EXPORT_MAX_PIXELS_DEFAULT;
    const byPixels = Math.sqrt(maxPixels / (width * height));
    const byDimension = EXPORT_MAX_DIMENSION / Math.max(width, height);
    return Math.max(1, Math.min(EXPORT_TARGET_SCALE, byPixels, byDimension));
}

/**
 * Export the schedule as an image.
 * Shows modal asking whether to include feedback points.
 * Always hides surplus instructor indicators.
 */
function exportScheduleAsImage() {
    pendingExportKind = 'image';
    document.getElementById('exportModal').classList.add('active');
}

/**
 * Copy the schedule as a table to the clipboard (for pasting into Word etc.).
 * Shares the feedback-points modal with the image export.
 */
function copyScheduleAsTable() {
    pendingExportKind = 'table';
    document.getElementById('exportModal').classList.add('active');
}

// Which export the shared options modal is currently serving: 'image' or 'table'
let pendingExportKind = 'image';

function runPendingExport(includeFeedback) {
    document.getElementById('exportModal').classList.remove('active');
    if (pendingExportKind === 'table') {
        copyScheduleTableToClipboard({ includeFeedback });
    } else {
        exportScheduleWithOptions({ includeFeedback });
    }
}

/**
 * Handle export with feedback points included.
 */
function handleExportWithFeedback() {
    runPendingExport(true);
}

/**
 * Handle export without feedback points.
 */
function handleExportWithoutFeedback() {
    runPendingExport(false);
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/**
 * Build the current month's schedule as an inline-styled HTML table
 * (Word and similar apps ignore stylesheets) plus a tab-separated plain-text version.
 * Mirrors renderCalendar(): skips non-class and cancelled days, honours merged groups.
 * @param {Object} options
 * @param {boolean} options.includeFeedback - Include feedback points
 * @returns {{html: string, text: string, rows: number}}
 */
function buildScheduleTable(options = {}) {
    const { includeFeedback = true } = options;
    const year = state.currentYear;
    const month = state.currentMonth;
    const groups = getGroupsForMonth(month);
    const title = `${MONTH_NAMES[month]} ${year}`;

    const border = 'border:1px solid #999999;';
    const cellStyle = `${border}padding:3px 4px;font-family:Calibri,Arial,sans-serif;font-size:9pt;text-align:center;vertical-align:middle;`;
    const headerStyle = `${cellStyle}background-color:#e9ecef;font-weight:bold;font-size:8pt;`;
    const dateStyle = `${cellStyle}background-color:#fafafa;font-weight:bold;text-align:left;`;

    // Percentage widths make the table fit the page text width, so no landscape/page setup is needed
    const dateWidth = 11;
    const groupWidth = Math.floor((100 - dateWidth) / groups.length);

    let html = `<div><p style="font-family:Calibri,Arial,sans-serif;font-size:13pt;font-weight:bold;">${escapeHtml(title)}</p>`;
    html += '<table border="1" cellspacing="0" cellpadding="3" width="100%" style="border-collapse:collapse;width:100%;table-layout:fixed;">';
    html += `<tr><th width="${dateWidth}%" style="${headerStyle}width:${dateWidth}%;">Date</th>`;
    for (const group of groups) {
        html += `<th width="${groupWidth}%" style="${headerStyle}width:${groupWidth}%;">${escapeHtml(GROUP_LABELS[group])}</th>`;
    }
    html += '</tr>';

    const textRows = [['Date', ...groups.map(g => GROUP_LABELS[g])].join('\t')];
    let rows = 0;

    for (let day = 1; day <= getDaysInMonth(year, month); day++) {
        const dateStr = formatDate(year, month, day);
        const dayOfWeek = new Date(year, month, day).getDay();
        if (!state.showAllDays && !isScheduledDay(dateStr)) continue;
        if (state.cancelledDays[dateStr]) continue;

        const dateLabel = `${DAY_NAMES[dayOfWeek]} ${day}`;
        html += `<tr><td style="${dateStyle}">${escapeHtml(dateLabel)}</td>`;
        const textCells = [dateLabel];

        for (const group of groups) {
            const mergeInfo = isGroupMerged(dateStr, group);
            if (mergeInfo.merged && groups.includes(mergeInfo.primary)) continue;

            const span = getMergeSpan(dateStr, group);
            const slot = getSlotData(dateStr, group);
            const instructor = slot.instructorId ? getInstructorById(slot.instructorId) : null;
            const assistants = (slot.assistants || []).map(id => getInstructorById(id)).filter(Boolean);
            const description = (slot.description || '').trim();
            const feedback = (slot.feedbackPoints || '').trim();

            let cell = '';
            const textParts = [];
            if (span > 1) {
                const label = getMergedGroupLabel(dateStr, group);
                cell += `<div style="font-size:7.5pt;color:#7b1fa2;">${escapeHtml(label)}</div>`;
            }
            const names = instructor ? instructor.name : '-';
            cell += `<div style="font-weight:bold;">${escapeHtml(names)}</div>`;
            textParts.push(names);
            if (assistants.length > 0) {
                const assistantNames = assistants.map(a => a.name).join(', ');
                cell += `<div style="font-size:8pt;color:#555555;">+ ${escapeHtml(assistantNames)}</div>`;
                textParts.push(`+ ${assistantNames}`);
            }
            if (description) {
                cell += `<div style="font-size:8.5pt;color:#333333;">${escapeHtml(description)}</div>`;
                textParts.push(description);
            }
            if (includeFeedback && feedback) {
                cell += `<div style="font-size:8pt;color:#0D47A1;">${escapeHtml(feedback).replace(/\n/g, '<br>')}</div>`;
                textParts.push(feedback.replace(/\s*\n\s*/g, ' '));
            }

            const colspan = span > 1 ? ` colspan="${span}"` : '';
            html += `<td${colspan} style="${cellStyle}">${cell}</td>`;
            textCells.push(textParts.join(' | '));
            for (let i = 1; i < span; i++) textCells.push('');
        }

        html += '</tr>';
        textRows.push(textCells.join('\t'));
        rows++;
    }

    html += '</table></div>';
    return { html, text: `${title}\n${textRows.join('\n')}`, rows };
}

/**
 * Write HTML (and plain text) to the clipboard. Uses the async Clipboard API and
 * falls back to selecting a temporary element and execCommand('copy').
 * @returns {Promise<boolean>} true if copied
 */
async function writeHtmlToClipboard(html, text) {
    try {
        if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
            await navigator.clipboard.write([
                new ClipboardItem({
                    'text/html': new Blob([html], { type: 'text/html' }),
                    'text/plain': new Blob([text], { type: 'text/plain' })
                })
            ]);
            return true;
        }
    } catch (err) {
        console.warn('Clipboard API failed, using fallback:', err);
    }

    const holder = document.createElement('div');
    holder.innerHTML = html;
    holder.style.position = 'fixed';
    holder.style.left = '-10000px';
    holder.style.top = '0';
    document.body.appendChild(holder);
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(holder);
    selection.removeAllRanges();
    selection.addRange(range);
    let ok = false;
    try {
        ok = document.execCommand('copy');
    } catch (err) {
        console.error('Fallback copy failed:', err);
    }
    selection.removeAllRanges();
    document.body.removeChild(holder);
    return ok;
}

async function copyScheduleTableToClipboard(options = {}) {
    const { html, text } = buildScheduleTable(options);
    const ok = await writeHtmlToClipboard(html, text);
    if (ok) {
        showToast('Schedule copied to clipboard. Now open Word and paste it there.', 'success', 6000);
    } else {
        showToast('Could not copy to clipboard. Try again.', 'error');
    }
}

/**
 * Export schedule with specific options.
 * @param {Object} options - Export options
 * @param {boolean} options.includeFeedback - Whether to include feedback points
 */
function exportScheduleWithOptions(options = {}) {
    const { includeFeedback = true } = options;
    
    const calendarElement = document.getElementById('calendarGrid');
    const monthName = MONTH_NAMES[state.currentMonth];
    const year = state.currentYear;
    
    // Temporarily hide elements for export
    const elementsToHide = [];
    
    // Always hide surplus indicators
    document.querySelectorAll('.surplus-indicator').forEach(el => {
        elementsToHide.push({ el, display: el.style.display });
        el.style.display = 'none';
    });
    
    // Hide feedback points if user opted out
    if (!includeFeedback) {
        document.querySelectorAll('.cell-feedback').forEach(el => {
            elementsToHide.push({ el, display: el.style.display });
            el.style.display = 'none';
        });
    }
    
    // Hide interactive elements (cancel buttons, add focus buttons)
    document.querySelectorAll('.cancel-btn, .add-desc, .remove-assistant').forEach(el => {
        elementsToHide.push({ el, display: el.style.display });
        el.style.display = 'none';
    });
    
    // Apply export mode for larger fonts and higher contrast
    calendarElement.classList.add('export-mode');
    
    showToast('Generating image...', 'success');
    
    html2canvas(calendarElement, {
        backgroundColor: '#ffffff',
        scale: computeExportScale(calendarElement.scrollWidth, calendarElement.scrollHeight),
        logging: false
    }).then(canvas => {
        // Remove export mode
        calendarElement.classList.remove('export-mode');
        
        // Restore hidden elements
        elementsToHide.forEach(({ el, display }) => {
            el.style.display = display;
        });
        
        // Create download link
        const link = document.createElement('a');
        link.download = `schedule-${monthName}-${year}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
        
        showToast('Schedule exported!', 'success');
    }).catch(err => {
        // Remove export mode
        calendarElement.classList.remove('export-mode');
        
        // Restore hidden elements on error too
        elementsToHide.forEach(({ el, display }) => {
            el.style.display = display;
        });
        
        console.error('Export failed:', err);
        showToast('Export failed. Try again.', 'error');
    });
}

/**
 * Prepare calendar for export by hiding non-exportable elements.
 * Returns a cleanup function to restore the elements.
 * @param {Object} options - Export options
 * @param {boolean} options.includeFeedback - Whether to include feedback points
 * @returns {Function} Cleanup function to restore hidden elements
 */
function prepareCalendarForExport(options = {}) {
    const { includeFeedback = true } = options;
    const elementsToHide = [];
    
    // Always hide surplus indicators
    document.querySelectorAll('.surplus-indicator').forEach(el => {
        elementsToHide.push({ el, display: el.style.display });
        el.style.display = 'none';
    });
    
    // Hide feedback points if user opted out
    if (!includeFeedback) {
        document.querySelectorAll('.cell-feedback').forEach(el => {
            elementsToHide.push({ el, display: el.style.display });
            el.style.display = 'none';
        });
    }
    
    // Hide interactive elements
    document.querySelectorAll('.cancel-btn, .add-desc, .remove-assistant').forEach(el => {
        elementsToHide.push({ el, display: el.style.display });
        el.style.display = 'none';
    });
    
    // Return cleanup function
    return function restoreCalendarAfterExport() {
        elementsToHide.forEach(({ el, display }) => {
            el.style.display = display;
        });
    };
}

// ============================================
// AVAILABLE INSTRUCTOR SURPLUS
// ============================================

/**
 * Get all instructors who are available on a given date but not yet assigned to any group
 * (either as main instructor or assistant).
 * @param {string} dateStr - Date in 'YYYY-MM-DD' format
 * @returns {Array} Array of instructor objects who are available but unassigned
 */
function getAvailableSurplusInstructors(dateStr) {
    // Get all instructor IDs that are assigned to any group on this date (main or assistant)
    const assignedIds = new Set();
    const daySchedule = state.schedule[dateStr];
    
    if (daySchedule) {
        // Check all possible groups (both old and new structures)
        const allPossibleGroups = Object.keys(GROUP_LABELS);
        for (const group of allPossibleGroups) {
            const slotData = daySchedule[group];
            if (slotData?.instructorId) {
                assignedIds.add(slotData.instructorId);
            }
            // Also include assistants
            if (slotData?.assistants) {
                slotData.assistants.forEach(id => assignedIds.add(id));
            }
        }
    }
    
    // Find instructors who are available on this date but not assigned
    return state.instructors.filter(instructor => {
        // Check if instructor is available on this date
        const isAvailable = instructor.availableDates.includes(dateStr);
        // Check if instructor can teach at least one group
        const canTeach = instructor.groups.length > 0;
        // Check if instructor is not already assigned (main or assistant)
        const isNotAssigned = !assignedIds.has(instructor.id);
        
        return isAvailable && canTeach && isNotAssigned;
    });
}

/**
 * Get the count of surplus instructors for a given date.
 * @param {string} dateStr - Date in 'YYYY-MM-DD' format
 * @returns {number} Count of available but unassigned instructors
 */
function getSurplusInstructorCount(dateStr) {
    return getAvailableSurplusInstructors(dateStr).length;
}

/**
 * Highlight instructor cards in the sidebar for the given instructor IDs.
 * Hides instructors that are not in the surplus list.
 * @param {string} idsString - Comma-separated instructor IDs
 */
function highlightSurplusInstructors(idsString) {
    const ids = new Set(idsString.split(',').filter(id => id.trim()));
    
    // Show only the surplus instructors, hide others
    document.querySelectorAll('.instructor-card').forEach(card => {
        const instructorId = card.dataset.instructorId;
        if (ids.has(instructorId)) {
            card.classList.add('surplus-highlight');
            card.classList.remove('surplus-hidden');
        } else {
            card.classList.add('surplus-hidden');
            card.classList.remove('surplus-highlight');
        }
    });
}

/**
 * Clear all surplus instructor highlights and show all instructors.
 */
function clearSurplusHighlight() {
    document.querySelectorAll('.instructor-card').forEach(card => {
        card.classList.remove('surplus-highlight', 'surplus-hidden');
    });
}
