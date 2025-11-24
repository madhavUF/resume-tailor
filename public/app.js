// DOM Elements
const uploadZone = document.getElementById('uploadZone');
const fileInput = document.getElementById('fileInput');
const fileName = document.getElementById('fileName');
const jobDescription = document.getElementById('jobDescription');
const jobUrl = document.getElementById('jobUrl');
const charCount = document.getElementById('charCount');
const apiKeyInput = document.getElementById('apiKey');
const toggleApiKeyBtn = document.getElementById('toggleApiKey');
const apiKeyLength = document.getElementById('apiKeyLength');
const submitBtn = document.getElementById('submitBtn');
const statusMessage = document.getElementById('statusMessage');
const loading = document.getElementById('loading');
const form = document.getElementById('resumeForm');
const btnPaste = document.getElementById('btnPaste');
const btnUrl = document.getElementById('btnUrl');
const pasteMode = document.getElementById('pasteMode');
const urlMode = document.getElementById('urlMode');

let selectedFile = null;
let currentMode = 'paste'; // 'paste' or 'url'

// Toggle API key visibility
toggleApiKeyBtn.addEventListener('click', () => {
    if (apiKeyInput.type === 'password') {
        apiKeyInput.type = 'text';
        toggleApiKeyBtn.textContent = '🙈';
        toggleApiKeyBtn.title = 'Hide API Key';
    } else {
        apiKeyInput.type = 'password';
        toggleApiKeyBtn.textContent = '👁️';
        toggleApiKeyBtn.title = 'Show API Key';
    }
});

// Update API key length display
apiKeyInput.addEventListener('input', () => {
    const length = apiKeyInput.value.length;
    if (length === 0) {
        apiKeyLength.textContent = '';
    } else if (length < 100) {
        apiKeyLength.textContent = `⚠️ API key length: ${length} characters (should be ~108 characters)`;
        apiKeyLength.style.color = '#d9534f';
    } else {
        apiKeyLength.textContent = `✓ API key length: ${length} characters`;
        apiKeyLength.style.color = '#5cb85c';
    }
    validateForm();
});

// Upload zone click handler
uploadZone.addEventListener('click', () => {
    fileInput.click();
});

// File input change handler
fileInput.addEventListener('change', (e) => {
    handleFileSelect(e.target.files[0]);
});

// Drag and drop handlers
uploadZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadZone.classList.add('drag-over');
});

uploadZone.addEventListener('dragleave', () => {
    uploadZone.classList.remove('drag-over');
});

uploadZone.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadZone.classList.remove('drag-over');

    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith('.docx')) {
        fileInput.files = e.dataTransfer.files;
        handleFileSelect(file);
    } else {
        showStatus('Please select a .docx file', 'error');
    }
});

// Handle file selection
function handleFileSelect(file) {
    if (!file) return;

    if (!file.name.endsWith('.docx')) {
        showStatus('Please select a .docx file', 'error');
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        showStatus('File size must be less than 5MB', 'error');
        return;
    }

    selectedFile = file;
    fileName.textContent = `📄 ${file.name}`;
    fileName.style.display = 'inline-block';
    uploadZone.classList.add('has-file');

    validateForm();
}

// Toggle buttons
btnPaste.addEventListener('click', () => {
    currentMode = 'paste';
    btnPaste.classList.add('active');
    btnUrl.classList.remove('active');
    btnPaste.style.background = '#667eea';
    btnPaste.style.color = 'white';
    btnPaste.style.borderColor = '#667eea';
    btnUrl.style.background = 'white';
    btnUrl.style.color = '#666';
    btnUrl.style.borderColor = '#e0e0e0';
    pasteMode.style.display = 'block';
    urlMode.style.display = 'none';
    jobUrl.value = '';
    validateForm();
});

btnUrl.addEventListener('click', () => {
    currentMode = 'url';
    btnUrl.classList.add('active');
    btnPaste.classList.remove('active');
    btnUrl.style.background = '#667eea';
    btnUrl.style.color = 'white';
    btnUrl.style.borderColor = '#667eea';
    btnPaste.style.background = 'white';
    btnPaste.style.color = '#666';
    btnPaste.style.borderColor = '#e0e0e0';
    urlMode.style.display = 'block';
    pasteMode.style.display = 'none';
    jobDescription.value = '';
    validateForm();
});

// Character count for job description
jobDescription.addEventListener('input', (e) => {
    charCount.textContent = e.target.value.length.toLocaleString();
    validateForm();
});

// Job URL input handler
jobUrl.addEventListener('input', () => {
    validateForm();
});

// Validate form
function validateForm() {
    let hasJobInfo = false;

    if (currentMode === 'paste') {
        hasJobInfo = jobDescription.value.trim().length > 0;
    } else {
        hasJobInfo = jobUrl.value.trim().length > 0;
    }

    const isValid = selectedFile &&
                   hasJobInfo &&
                   apiKeyInput.value.trim().length > 0;
    submitBtn.disabled = !isValid;
}

// Show status message
function showStatus(message, type) {
    statusMessage.textContent = message;
    statusMessage.className = `status-message status-${type} show`;

    // Auto-hide success messages after 5 seconds
    if (type === 'success') {
        setTimeout(() => {
            statusMessage.classList.remove('show');
        }, 5000);
    }
}

// Hide status message
function hideStatus() {
    statusMessage.classList.remove('show');
}

// Form submission
form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Validate based on current mode
    if (!selectedFile || !apiKeyInput.value.trim()) {
        showStatus('Please fill in all required fields', 'error');
        return;
    }

    if (currentMode === 'paste' && !jobDescription.value.trim()) {
        showStatus('Please paste the job description', 'error');
        return;
    }

    if (currentMode === 'url' && !jobUrl.value.trim()) {
        showStatus('Please provide a job URL', 'error');
        return;
    }

    // Show loading state
    loading.classList.add('show');
    submitBtn.disabled = true;
    hideStatus();

    try {
        // Create form data
        const formData = new FormData();
        formData.append('resume', selectedFile);
        formData.append('apiKey', apiKeyInput.value.trim());

        if (currentMode === 'paste') {
            formData.append('jobDescription', jobDescription.value.trim());
        } else {
            formData.append('jobUrl', jobUrl.value.trim());
        }

        // Send request
        const response = await fetch('/tailor', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to tailor resume');
        }

        // Get the file
        const blob = await response.blob();

        // Create download link
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Tailored_Resume.docx';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);

        // Show success message
        showStatus('Resume tailored successfully! Your download should start automatically.', 'success');

        // Reset form after successful submission
        setTimeout(() => {
            resetForm();
        }, 2000);

    } catch (error) {
        console.error('Error:', error);
        showStatus(error.message || 'An error occurred while tailoring your resume. Please try again.', 'error');
    } finally {
        loading.classList.remove('show');
        validateForm();
    }
});

// Reset form
function resetForm() {
    selectedFile = null;
    fileName.textContent = '';
    fileName.style.display = 'none';
    uploadZone.classList.remove('has-file');
    jobDescription.value = '';
    jobUrl.value = '';
    charCount.textContent = '0';
    fileInput.value = '';
    // Keep API key for convenience
    validateForm();
}

// Initial validation
validateForm();
