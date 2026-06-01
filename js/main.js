/**
 * CanteenFlow Static Edition - Pure Client Side Simulation & LocalStorage Database
 */

// ==============================================================================
// 0. Database Seeding & Initialization (LocalStorage)
// ==============================================================================

const defaultEmployees = [
    { employee_id: "EMP001", employee_name: "John Doe", department: "Engineering" },
    { employee_id: "EMP002", employee_name: "Jane Smith", department: "Marketing" },
    { employee_id: "EMP003", employee_name: "Alex Johnson", department: "Human Resources" },
    { employee_id: "EMP004", employee_name: "Emily Brown", department: "Finance" },
    { employee_id: "EMP005", employee_name: "Michael Green", department: "Operations" }
];

// Helper: Get local storage collections
function getLocalEmployees() {
    let emps = localStorage.getItem("canteen_employees");
    if (!emps) {
        localStorage.setItem("canteen_employees", JSON.stringify(defaultEmployees));
        return defaultEmployees;
    }
    return JSON.parse(emps);
}

function getLocalBookings() {
    let bookings = localStorage.getItem("canteen_bookings");
    if (!bookings) {
        localStorage.setItem("canteen_bookings", JSON.stringify([]));
        return [];
    }
    return JSON.parse(bookings);
}

function saveLocalBookings(bookings) {
    localStorage.setItem("canteen_bookings", JSON.stringify(bookings));
}

// Helper: Date & Time formatters
function getTodayDateString() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function getNowTimeString() {
    const d = new Date();
    const dateStr = getTodayDateString();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const seconds = String(d.getSeconds()).padStart(2, '0');
    return `${dateStr} ${hours}:${minutes}:${seconds}`;
}

// Automatically initialize databases on load
document.addEventListener("DOMContentLoaded", () => {
    getLocalEmployees();
    getLocalBookings();
});

// ==============================================================================
// 1. Employee Kiosk Booking Logic
// ==============================================================================

let activeKioskEmployeeId = "";
let activeKioskEmployeeName = "";
let activeKioskEmployeeDept = "";
let kioskResetTimeout = null;

/**
 * Quick Helper to copy test IDs to input field and automatically proceed
 */
async function copyId(empId) {
    const input = document.getElementById("employeeId");
    if (input) {
        input.value = empId;
        
        // Visual cue of copy
        const badge = event.currentTarget;
        const originalText = badge.innerHTML;
        badge.innerHTML = 'Copied! <i class="fa-solid fa-check"></i>';
        badge.classList.add("bg-success-soft");
        
        setTimeout(async () => {
            badge.innerHTML = originalText;
            badge.classList.remove("bg-success-soft");
            // Auto-proceed to step 2
            await proceedToBooking(null);
        }, 300);
    }
}

/**
 * Step 1 -> Step 2 transition: Verifies Employee ID in LocalStorage and shows meal options
 */
async function proceedToBooking(event) {
    if (event) event.preventDefault();

    const empInput = document.getElementById("employeeId");
    const feedbackDiv = document.getElementById("bookingFeedback");
    const step1 = document.getElementById("bookingStep1");
    const step2 = document.getElementById("bookingStep2");

    if (!empInput || !feedbackDiv || !step1 || !step2) return;

    const employeeId = empInput.value.trim().toUpperCase();

    if (!employeeId) {
        showFeedback(feedbackDiv, "Please enter your Employee ID.", "error");
        return;
    }

    // Verify employee in local storage
    const employees = getLocalEmployees();
    const employee = employees.find(e => e.employee_id === employeeId);

    if (employee) {
        // Save state
        activeKioskEmployeeId = employee.employee_id;
        activeKioskEmployeeName = employee.employee_name;
        activeKioskEmployeeDept = employee.department;

        // Set greeting & names
        document.getElementById("kioskEmployeeName").textContent = employee.employee_name;

        // Transition UI
        step1.classList.add("d-none");
        step2.classList.remove("d-none");
        feedbackDiv.classList.add("d-none");
    } else {
        showFeedback(feedbackDiv, `<i class="fa-solid fa-circle-exclamation me-2"></i> Employee ID '${employeeId}' is not registered in the system.`, "error");
    }
}

/**
 * Resets the Kiosk flow back to Step 1 (ID entry)
 */
function resetBookingFlow() {
    if (kioskResetTimeout) {
        clearTimeout(kioskResetTimeout);
        kioskResetTimeout = null;
    }

    // Reset state
    activeKioskEmployeeId = "";
    activeKioskEmployeeName = "";
    activeKioskEmployeeDept = "";

    // Clear input
    const empInput = document.getElementById("employeeId");
    if (empInput) empInput.value = "";

    // Toggle steps
    const step1 = document.getElementById("bookingStep1");
    const step2 = document.getElementById("bookingStep2");
    const feedbackDiv = document.getElementById("bookingFeedback");

    if (step1 && step2) {
        step2.classList.add("d-none");
        step1.classList.remove("d-none");
    }
    if (feedbackDiv) {
        feedbackDiv.classList.add("d-none");
    }
}

/**
 * Submit food booking request in Step 2 (Saves to LocalStorage bookings)
 */
async function bookMeal(mealType) {
    const feedbackDiv = document.getElementById("bookingFeedback");
    if (!feedbackDiv) return;

    if (!activeKioskEmployeeId) {
        showFeedback(feedbackDiv, "Error: Employee session lost. Resetting Kiosk...", "error");
        setTimeout(resetBookingFlow, 2000);
        return;
    }

    const todayDate = getTodayDateString();
    const bookings = getLocalBookings();

    // Check for duplicate booking: same employee, same meal, same date
    const duplicate = bookings.find(b => 
        b.employee_id === activeKioskEmployeeId && 
        b.meal_type === mealType && 
        b.booking_date === todayDate
    );

    if (duplicate) {
        showFeedback(feedbackDiv, `<i class="fa-solid fa-circle-exclamation me-2"></i> Duplicate Booking! ${activeKioskEmployeeId} has already booked ${mealType} for today (${todayDate}).`, "error");
        return;
    }

    // Create and save new booking
    const newBooking = {
        booking_id: bookings.length > 0 ? Math.max(...bookings.map(b => b.booking_id)) + 1 : 1,
        employee_id: activeKioskEmployeeId,
        employee_name: activeKioskEmployeeName,
        department: activeKioskEmployeeDept,
        meal_type: mealType,
        booking_date: todayDate,
        booking_time: getNowTimeString(),
        status: "booked",
        served_time: null
    };

    bookings.push(newBooking);
    saveLocalBookings(bookings);

    // Kiosk feedback
    showFeedback(feedbackDiv, `
        <div class="text-center py-2">
            <h4 class="fw-bold mb-1 text-white"><i class="fa-solid fa-circle-check text-success me-2"></i>Booking Confirmed!</h4>
            <p class="mb-0 small text-light-emerald">Successfully booked ${mealType} for ${activeKioskEmployeeName}!</p>
            <p class="mb-0 mt-2 text-muted small"><i class="fa-solid fa-arrows-spin fa-spin me-1"></i>Kiosk resetting in 3 seconds...</p>
        </div>
    `, "success");
    
    kioskResetTimeout = setTimeout(resetBookingFlow, 3500);
}

// ==============================================================================
// 2. Canteen Staff Verification & Serving (LocalStorage Lookup)
// ==============================================================================

/**
 * Search active bookings for today from LocalStorage
 */
async function searchEmployeeBookings(event) {
    if (event) event.preventDefault();

    const empInput = document.getElementById("searchEmployeeId");
    const resultsContainer = document.getElementById("verificationResults");
    const feedbackDiv = document.getElementById("verificationFeedback");

    if (!empInput || !resultsContainer || !feedbackDiv) return;

    const employeeId = empInput.value.trim().toUpperCase();

    if (!employeeId) {
        showFeedback(feedbackDiv, "Please enter an Employee ID to search.", "error");
        return;
    }

    // Lookup employee
    const employees = getLocalEmployees();
    const employee = employees.find(e => e.employee_id === employeeId);

    if (!employee) {
        feedbackDiv.classList.remove("d-none");
        resultsContainer.classList.add("d-none");
        showFeedback(feedbackDiv, `<i class="fa-solid fa-triangle-exclamation me-2"></i> Employee ID '${employeeId}' is not registered.`, "error");
        return;
    }

    feedbackDiv.classList.add("d-none");
    const todayDate = getTodayDateString();
    const bookings = getLocalBookings();

    // Query bookings for this employee for today
    const employeeBookings = bookings.filter(b => 
        b.employee_id === employeeId && 
        b.booking_date === todayDate
    ).sort((a, b) => b.booking_id - a.booking_id);

    // Render profile details
    document.getElementById("employeeNameText").textContent = employee.employee_name;
    document.getElementById("employeeIdText").textContent = employee.employee_id;
    document.getElementById("employeeDeptText").textContent = employee.department;

    // Render bookings list
    const listContainer = document.getElementById("todayBookingsContainer");
    listContainer.innerHTML = "";

    if (employeeBookings.length === 0) {
        listContainer.innerHTML = `
            <div class="text-center py-4 text-muted">
                <i class="fa-solid fa-clipboard-question fa-2x mb-2"></i>
                <p class="mb-0">No active bookings registered for this employee today.</p>
            </div>
        `;
        document.getElementById("bookingStatusSummaryBadge").className = "badge-status-pill text-uppercase badge-status-booked";
        document.getElementById("bookingStatusSummaryBadge").textContent = "No Bookings";
    } else {
        let pendingCount = 0;
        employeeBookings.forEach(b => {
            const isServed = b.status === "served";
            if (!isServed) pendingCount++;

            const mealClass = b.meal_type === "Breakfast" ? "bg-amber-soft" : (b.meal_type === "Lunch" ? "bg-success-soft" : "bg-indigo-soft");
            const icon = b.meal_type === "Breakfast" ? "fa-coffee" : (b.meal_type === "Lunch" ? "fa-burger" : "fa-moon");

            const card = document.createElement("div");
            card.className = "booking-item-card";
            card.innerHTML = `
                <div class="d-flex align-items-center gap-3">
                    <div class="meal-badge-icon ${mealClass}">
                        <i class="fa-solid ${icon} fa-lg"></i>
                    </div>
                    <div>
                        <h6 class="text-white fw-bold mb-0">${b.meal_type}</h6>
                        <span class="small text-muted">Booked: ${b.booking_time.split(" ")[1]}</span>
                    </div>
                </div>
                <div class="d-flex align-items-center gap-3 flex-wrap">
                    ${isServed 
                        ? `<span class="badge-status-pill badge-status-served">
                             <i class="fa-solid fa-check-double me-1"></i> SERVED AT ${b.served_time.split(" ")[1]}
                           </span>`
                        : `<span class="badge-status-pill badge-status-booked me-1">
                             <i class="fa-solid fa-clock me-1"></i> BOOKED
                           </span>`
                    }
                    ${!isServed 
                        ? `<button class="btn btn-accent px-4 py-2 small" onclick="serveMeal(${b.booking_id})">
                             <i class="fa-solid fa-circle-check me-2"></i>Mark served
                           </button>`
                        : ""
                    }
                </div>
            `;
            listContainer.appendChild(card);
        });

        // Update status badge
        if (pendingCount > 0) {
            document.getElementById("bookingStatusSummaryBadge").className = "badge-status-pill text-uppercase badge-status-booked";
            document.getElementById("bookingStatusSummaryBadge").textContent = `${pendingCount} Pending`;
        } else {
            document.getElementById("bookingStatusSummaryBadge").className = "badge-status-pill text-uppercase badge-status-served";
            document.getElementById("bookingStatusSummaryBadge").textContent = "All Served";
        }
    }

    resultsContainer.classList.remove("d-none");
}

/**
 * Mark a specific booking ID as served in LocalStorage
 */
function serveMeal(bookingId) {
    const bookings = getLocalBookings();
    const bookingIndex = bookings.findIndex(b => b.booking_id === bookingId);

    if (bookingIndex !== -1) {
        const booking = bookings[bookingIndex];
        
        if (booking.status === "served") {
            alert(`${booking.meal_type} has already been served.`);
            return;
        }

        // Update status
        booking.status = "served";
        booking.served_time = getNowTimeString();
        bookings[bookingIndex] = booking;
        
        saveLocalBookings(bookings);

        // Refresh details list
        const currentSearchId = document.getElementById("employeeIdText").textContent.trim();
        if (currentSearchId) {
            document.getElementById("searchEmployeeId").value = currentSearchId;
            searchEmployeeBookings(null);
        }
    } else {
        alert("Booking ID not found!");
    }
}

// ==============================================================================
// 3. Real-Time Report Dashboard Simulation
// ==============================================================================

/**
 * Fetch and calculate dashboard statistics from LocalStorage
 */
function loadDashboardData() {
    const tableBody = document.getElementById("bookingsTableBody");
    if (!tableBody) return;

    const todayDate = getTodayDateString();
    const bookings = getLocalBookings();

    // Query bookings logged today
    const todayBookings = bookings.filter(b => b.booking_date === todayDate)
                                  .sort((a, b) => b.booking_id - a.booking_id);

    // Calculate aggregated KPI statistics
    const totalBookings = todayBookings.length;
    const totalServed = todayBookings.filter(b => b.status === "served").length;
    const totalPending = todayBookings.filter(b => b.status === "booked").length;

    // Meal counts
    const mealCounts = { Breakfast: 0, Lunch: 0, Dinner: 0 };
    todayBookings.forEach(b => {
        if (mealCounts[b.meal_type] !== undefined) {
            mealCounts[b.meal_type]++;
        }
    });

    let ratio = 0;
    if (totalBookings > 0) {
        ratio = Math.round((totalServed / totalBookings) * 100);
    }

    // 1. Populate stats cards
    document.getElementById("statTotalBookings").textContent = totalBookings;
    document.getElementById("statServed").textContent = totalServed;
    document.getElementById("statPending").textContent = totalPending;
    document.getElementById("statServedRatio").textContent = `${ratio}%`;

    // 2. Populate Meal breakdown counts
    document.getElementById("statMealBreakfast").textContent = mealCounts.Breakfast;
    document.getElementById("statMealLunch").textContent = mealCounts.Lunch;
    document.getElementById("statMealDinner").textContent = mealCounts.Dinner;

    // 3. Render Bookings Table rows
    tableBody.innerHTML = "";
    document.getElementById("tableRowCounter").textContent = `${todayBookings.length} bookings logged`;

    if (todayBookings.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="8" class="text-center py-5 text-muted">
                    <i class="fa-solid fa-calendar-xmark fa-2x mb-3 text-muted d-block mx-auto"></i>
                    No bookings registered today yet. Go to "Book Food" page to make the first booking!
                </td>
            </tr>
        `;
    } else {
        todayBookings.forEach(b => {
            const row = document.createElement("tr");
            const isServed = b.status === "served";
            
            row.innerHTML = `
                <td><span class="text-muted fw-bold">#${b.booking_id}</span></td>
                <td><code class="text-accent fw-bold">${b.employee_id}</code></td>
                <td><span class="fw-semibold text-white">${b.employee_name}</span></td>
                <td><span class="small text-light">${b.department}</span></td>
                <td>
                    <span class="fw-bold text-white">
                        <i class="fa-solid ${b.meal_type === 'Breakfast' ? 'fa-coffee text-amber' : (b.meal_type === 'Lunch' ? 'fa-burger text-success' : 'fa-moon text-indigo')} me-1.5 small"></i>
                        ${b.meal_type}
                    </span>
                </td>
                <td><span class="text-muted small">${b.booking_time.split(" ")[1]}</span></td>
                <td>
                    ${isServed 
                        ? `<span class="badge badge-status-pill badge-status-served">SERVED</span>`
                        : `<span class="badge badge-status-pill badge-status-booked">BOOKED</span>`
                    }
                </td>
                <td>
                    ${isServed 
                        ? `<span class="text-success small fw-semibold"><i class="fa-solid fa-circle-check me-1"></i>${b.served_time.split(" ")[1]}</span>`
                        : `<span class="text-muted">-</span>`
                    }
                </td>
            `;
            tableBody.appendChild(row);
        });
    }
}

// ==============================================================================
// 4. Shared Helpers
// ==============================================================================

/**
 * Display notification banners in target containers
 */
function showFeedback(container, message, type) {
    container.className = `feedback-banner feedback-${type}`;
    
    let icon = "fa-circle-info";
    if (type === "success") icon = "fa-circle-check";
    if (type === "error") icon = "fa-triangle-exclamation";
    if (type === "info") icon = "fa-spinner fa-spin";
    
    container.innerHTML = `
        <i class="fa-solid ${icon} fa-lg"></i>
        <div>${message}</div>
    `;
    container.classList.remove("d-none");
    
    if (type === "success") {
        setTimeout(() => {
            container.classList.add("d-none");
        }, 5000);
    }
}
