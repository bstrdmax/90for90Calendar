// --- State Management ---
const state = {
    currentDate: new Date(),
    view: 'calendar', // 'calendar' or 'list'
    appointments: loadAppointments()
};

function loadAppointments() {
    try {
        const stored = localStorage.getItem('plumbingAppointments');
        return stored ? JSON.parse(stored) : [];
    } catch (e) {
        console.error("Failed to load appointments", e);
        return [];
    }
}

// --- DOM Elements ---
const calendarViewContainer = document.getElementById('calendarViewContainer');
const listViewContainer = document.getElementById('listViewContainer');
const calendarGrid = document.getElementById('calendarGrid');
const listGrid = document.getElementById('listGrid');
const emptyListState = document.getElementById('emptyListState');
const currentMonthDisplay = document.getElementById('currentMonthDisplay');
const modal = document.getElementById('appointmentModal');
const form = document.getElementById('appointmentForm');
const toast = document.getElementById('toast');

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    renderCurrentView();
    setupEventListeners();
});

// --- Core Logic ---

function setupEventListeners() {
    document.getElementById('prevMonthBtn').addEventListener('click', () => changeMonth(-1));
    document.getElementById('nextMonthBtn').addEventListener('click', () => changeMonth(1));
    document.getElementById('todayBtn').addEventListener('click', () => {
        state.currentDate = new Date();
        renderCurrentView();
    });

    form.addEventListener('submit', handleFormSubmit);

    // Drag and Drop functionality (Calendar only)
    document.addEventListener('dragstart', handleDragStart);
    document.addEventListener('dragover', handleDragOver);
    document.addEventListener('drop', handleDrop);
}

// Global functions for HTML access
window.switchView = function(viewName) {
    state.view = viewName;
    
    // Update Buttons
    document.getElementById('calendarViewBtn').classList.toggle('active', viewName === 'calendar');
    document.getElementById('listViewBtn').classList.toggle('active', viewName === 'list');
    
    // Toggle Visibility
    if (viewName === 'calendar') {
        calendarViewContainer.classList.remove('hidden');
        listViewContainer.classList.add('hidden');
    } else {
        calendarViewContainer.classList.add('hidden');
        listViewContainer.classList.remove('hidden');
    }

    renderCurrentView();
};

function saveToStorage() {
    localStorage.setItem('plumbingAppointments', JSON.stringify(state.appointments));
}

function renderCurrentView() {
    const year = state.currentDate.getFullYear();
    const month = state.currentDate.getMonth();
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    
    // Update Header
    currentMonthDisplay.textContent = `${monthNames[month]} ${year}`;

    if (state.view === 'calendar') {
        renderCalendar(year, month);
    } else {
        renderList(year, month);
    }
}

function renderCalendar(year, month) {
    calendarGrid.innerHTML = '';
    
    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const today = new Date();
    const isCurrentMonth = today.getMonth() === month && today.getFullYear() === year;

    // Previous Month's Filler Days
    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
        const dayNum = daysInPrevMonth - i;
        const cell = createDayCell(dayNum, true, getFullDateString(year, month - 1, dayNum));
        calendarGrid.appendChild(cell);
    }

    // Current Month's Days
    for (let i = 1; i <= daysInMonth; i++) {
        const dateString = getFullDateString(year, month, i);
        const isToday = isCurrentMonth && i === today.getDate();
        const cell = createDayCell(i, false, dateString, isToday);
        
        // Add appointments for this day
        const dayAppointments = state.appointments.filter(app => app.date === dateString);
        dayAppointments.sort((a, b) => a.time.localeCompare(b.time));

        const contentDiv = cell.querySelector('.day-content');
        dayAppointments.forEach(app => {
            const appEl = createAppointmentCard(app);
            contentDiv.appendChild(appEl);
        });

        calendarGrid.appendChild(cell);
    }

    // Next Month's Filler Days
    const totalCells = firstDayOfMonth + daysInMonth;
    const remainingCells = 42 - totalCells; 
    
    for (let i = 1; i <= remainingCells; i++) {
        const cell = createDayCell(i, true, getFullDateString(year, month + 1, i));
        calendarGrid.appendChild(cell);
    }
}

function renderList(year, month) {
    listGrid.innerHTML = '';
    
    // Filter appointments for the current month
    const filteredApps = state.appointments.filter(app => {
        if (!app.date) return false;
        const [y, m, d] = app.date.split('-').map(Number);
        return y === year && (m - 1) === month;
    });

    // Sort by Date then Time
    filteredApps.sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.time.localeCompare(b.time);
    });

    if (filteredApps.length === 0) {
        emptyListState.classList.remove('hidden');
        listGrid.classList.add('hidden');
        return;
    }

    emptyListState.classList.add('hidden');
    listGrid.classList.remove('hidden');

    filteredApps.forEach(app => {
        const item = createListItem(app);
        listGrid.appendChild(item);
    });
}

// --- Component Creation ---

function createDayCell(dayNum, isOtherMonth, dateString, isToday = false) {
    const div = document.createElement('div');
    div.className = `calendar-day ${isOtherMonth ? 'other-month' : ''} ${isToday ? 'today' : ''}`;
    div.dataset.date = dateString;
    
    div.addEventListener('dragover', (e) => e.preventDefault());

    if (!isOtherMonth) {
        const addBtn = document.createElement('button');
        addBtn.className = 'add-task-btn';
        addBtn.innerHTML = '<i class="fa-solid fa-plus"></i>';
        addBtn.onclick = (e) => {
            e.stopPropagation();
            window.openModal(null, dateString);
        };
        div.appendChild(addBtn);
    }

    const numberSpan = document.createElement('span');
    numberSpan.className = `day-number ${isToday ? 'today-badge' : ''}`;
    numberSpan.textContent = dayNum;
    div.appendChild(numberSpan);

    const contentDiv = document.createElement('div');
    contentDiv.className = 'day-content';
    div.appendChild(contentDiv);

    div.addEventListener('click', (e) => {
        if(e.target === div || e.target === contentDiv) {
            window.openModal(null, dateString);
        }
    });

    return div;
}

function createAppointmentCard(app) {
    const div = document.createElement('div');
    div.className = `appointment-card status-${app.status}`;
    div.draggable = true;
    div.dataset.id = app.id;
    
    div.innerHTML = `
        <div class="app-header">
            <span class="app-time">${formatTime(app.time)}</span>
            ${getServiceIcon(app.serviceType)}
        </div>
        <div class="app-customer">${app.customerName}</div>
        <div class="app-type">${app.serviceType}</div>
    `;
    
    div.onclick = (e) => {
        e.stopPropagation();
        window.openModal(app);
    };

    return div;
}

function createListItem(app) {
    const div = document.createElement('div');
    div.className = 'list-item';
    
    // Robust date parsing
    let dateFormatted = app.date;
    if (app.date) {
        const [y, m, d] = app.date.split('-').map(Number);
        // Create date using numbers to avoid timezone issues
        const dateObj = new Date(y, m - 1, d);
        if (!isNaN(dateObj.getTime())) {
            dateFormatted = dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        }
    }

    div.innerHTML = `
        <div class="col-date">
            <span class="date-main">${dateFormatted}</span>
            <span class="time-sub">${formatTime(app.time)}</span>
        </div>
        <div class="col-details">
            <span class="customer-name">${app.customerName}</span>
            <div class="job-address"><i class="fa-solid fa-location-dot"></i> ${app.address}</div>
            <span class="job-type-badge">${getServiceIcon(app.serviceType)} ${app.serviceType}</span>
        </div>
        <div class="col-status">
            <span class="status-pill ${app.status}">${app.status}</span>
        </div>
        <div class="col-actions">
            <button class="action-btn" title="Edit" onclick="triggerEdit('${app.id}')">
                <i class="fa-solid fa-pen"></i>
            </button>
            <button class="action-btn delete-btn" title="Delete" onclick="triggerDelete('${app.id}')">
                <i class="fa-solid fa-trash"></i>
            </button>
        </div>
    `;

    return div;
}

// --- Helpers ---

// Proxy function for HTML onclick attributes
window.triggerEdit = (id) => {
    const app = state.appointments.find(a => a.id === id);
    if (app) window.openModal(app);
};

window.triggerDelete = (id) => {
    if (confirm('Delete this appointment?')) {
        deleteAppointmentById(id);
    }
};

function getServiceIcon(type) {
    let icon = 'fa-wrench';
    if (type && type.includes('Leak')) icon = 'fa-droplet';
    if (type && type.includes('Clog')) icon = 'fa-ban';
    if (type && type.includes('Water Heater')) icon = 'fa-temperature-arrow-up';
    if (type && type.includes('Emergency')) icon = 'fa-bell';
    return `<i class="fa-solid ${icon}"></i>`;
}

function formatTime(timeStr) {
    if (!timeStr) return '';
    const [hour, minute] = timeStr.split(':');
    const h = parseInt(hour);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${minute} ${ampm}`;
}

function getFullDateString(year, month, day) {
    const d = new Date(year, month, day);
    // Adjust for timezone offset to get YYYY-MM-DD correctly
    const offset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - offset).toISOString().split('T')[0];
}

function changeMonth(delta) {
    state.currentDate.setMonth(state.currentDate.getMonth() + delta);
    renderCurrentView();
}

// --- CRUD Operations ---

// Make global
window.openModal = function(appointment = null, dateStr = null) {
    const title = document.getElementById('modalTitle');
    const deleteBtn = document.getElementById('deleteBtn');
    const idInput = document.getElementById('appointmentId');
    
    form.reset();

    if (appointment) {
        title.textContent = "Edit Job";
        deleteBtn.classList.remove('hidden');
        idInput.value = appointment.id;
        
        document.getElementById('customerName').value = appointment.customerName || '';
        document.getElementById('address').value = appointment.address || '';
        document.getElementById('appointmentDate').value = appointment.date || '';
        document.getElementById('appointmentTime').value = appointment.time || '';
        document.getElementById('serviceType').value = appointment.serviceType || 'Leak Repair';
        document.getElementById('status').value = appointment.status || 'scheduled';
        document.getElementById('notes').value = appointment.notes || '';
    } else {
        title.textContent = "New Job";
        deleteBtn.classList.add('hidden');
        idInput.value = '';
        
        if (dateStr) {
            document.getElementById('appointmentDate').value = dateStr;
        }
        document.getElementById('status').value = 'scheduled';
        document.getElementById('serviceType').value = 'Leak Repair';
    }

    modal.classList.add('active');
};

// Make global
window.closeModal = function() {
    modal.classList.remove('active');
};

function handleFormSubmit(e) {
    e.preventDefault();
    
    const formData = {
        id: document.getElementById('appointmentId').value || Date.now().toString(),
        customerName: document.getElementById('customerName').value,
        address: document.getElementById('address').value,
        date: document.getElementById('appointmentDate').value,
        time: document.getElementById('appointmentTime').value,
        serviceType: document.getElementById('serviceType').value,
        status: document.getElementById('status').value,
        notes: document.getElementById('notes').value
    };

    const existingIndex = state.appointments.findIndex(app => app.id === formData.id);

    if (existingIndex > -1) {
        state.appointments[existingIndex] = formData;
        showToast("Job updated successfully");
    } else {
        state.appointments.push(formData);
        showToast("New job scheduled");
    }

    saveToStorage();
    renderCurrentView();
    window.closeModal();
}

// Make global
window.deleteAppointment = function() {
    const id = document.getElementById('appointmentId').value;
    if (confirm('Are you sure you want to delete this job?')) {
        deleteAppointmentById(id);
        window.closeModal();
    }
};

function deleteAppointmentById(id) {
    state.appointments = state.appointments.filter(app => app.id !== id);
    saveToStorage();
    renderCurrentView();
    showToast("Job deleted");
}

// --- Drag and Drop Logic ---
let draggedAppointmentId = null;

function handleDragStart(e) {
    if (e.target.closest('.appointment-card')) {
        draggedAppointmentId = e.target.closest('.appointment-card').dataset.id;
        e.dataTransfer.effectAllowed = 'move';
        e.target.style.opacity = '0.5';
    }
}

function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
}

function handleDrop(e) {
    e.preventDefault();
    const dropTarget = e.target.closest('.calendar-day');
    
    if (dropTarget && draggedAppointmentId) {
        const newDate = dropTarget.dataset.date;
        const appointment = state.appointments.find(app => app.id === draggedAppointmentId);
        
        if (appointment && appointment.date !== newDate) {
            appointment.date = newDate;
            saveToStorage();
            renderCurrentView();
            showToast(`Rescheduled to ${newDate}`);
        }
    }
    // Always re-render to clear drag effects
    renderCurrentView();
}

function showToast(message) {
    const msgEl = document.getElementById('toastMessage');
    msgEl.textContent = message;
    toast.classList.add('visible');
    setTimeout(() => {
        toast.classList.remove('visible');
    }, 3000);
}