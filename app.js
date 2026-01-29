// MedGemma Web Interface

let selectedFile = null;
let serverUrl = localStorage.getItem('medgemmaServerUrl') || 'http://100.126.157.48:8001';

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('serverUrl').value = serverUrl;
    setupEventListeners();
    testConnection();
});

function setupEventListeners() {
    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('fileInput');
    const analysisType = document.getElementById('analysisType');

    // Drag and drop
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFile(files[0]);
        }
    });

    // Click to upload
    dropZone.addEventListener('click', () => {
        fileInput.click();
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFile(e.target.files[0]);
        }
    });

    // Analysis type change
    analysisType.addEventListener('change', () => {
        const customGroup = document.getElementById('customPromptGroup');
        customGroup.style.display = analysisType.value === 'custom' ? 'block' : 'none';
    });

    // Server URL change
    document.getElementById('serverUrl').addEventListener('change', (e) => {
        serverUrl = e.target.value;
        localStorage.setItem('medgemmaServerUrl', serverUrl);
    });
}

function handleFile(file) {
    if (!file.type.startsWith('image/')) {
        showError('Please select an image file');
        return;
    }

    selectedFile = file;

    // Show preview
    const reader = new FileReader();
    reader.onload = (e) => {
        document.getElementById('imagePreview').src = e.target.result;
        document.getElementById('previewContainer').style.display = 'block';
        document.getElementById('dropZone').style.display = 'none';
        document.getElementById('analyzeBtn').disabled = false;
    };
    reader.readAsDataURL(file);

    hideError();
    hideResult();
}

function clearImage() {
    selectedFile = null;
    document.getElementById('previewContainer').style.display = 'none';
    document.getElementById('dropZone').style.display = 'block';
    document.getElementById('analyzeBtn').disabled = true;
    document.getElementById('fileInput').value = '';
    hideResult();
}

async function testConnection() {
    const statusEl = document.getElementById('connectionStatus');
    statusEl.textContent = 'Testing...';
    statusEl.className = '';

    try {
        const response = await fetch(`${serverUrl}/health`, {
            method: 'GET',
            mode: 'cors',
        });

        if (response.ok) {
            const data = await response.json();
            statusEl.textContent = `Connected (${data.device})`;
            statusEl.className = 'connected';
        } else {
            throw new Error('Server error');
        }
    } catch (error) {
        statusEl.textContent = 'Disconnected';
        statusEl.className = 'disconnected';
    }
}

async function analyzeImage() {
    if (!selectedFile) {
        showError('Please select an image first');
        return;
    }

    const analyzeBtn = document.getElementById('analyzeBtn');
    const btnText = analyzeBtn.querySelector('.btn-text');
    const btnLoading = analyzeBtn.querySelector('.btn-loading');

    // Show loading state
    btnText.style.display = 'none';
    btnLoading.style.display = 'flex';
    analyzeBtn.disabled = true;
    hideError();
    hideResult();

    try {
        const analysisType = document.getElementById('analysisType').value;
        let endpoint = '/analyze';
        let formData = new FormData();
        formData.append('file', selectedFile);

        // Set endpoint and prompts based on analysis type
        switch (analysisType) {
            case 'xray':
                endpoint = '/analyze/xray';
                break;
            case 'ct':
                endpoint = '/analyze/ct';
                break;
            case 'pathology':
                endpoint = '/analyze/pathology';
                break;
            case 'custom':
                const customPrompt = document.getElementById('customPrompt').value;
                if (!customPrompt.trim()) {
                    throw new Error('Please enter a custom prompt');
                }
                formData.append('prompt', customPrompt);
                break;
            default:
                formData.append('prompt', 'Provide a detailed analysis of this medical image. Describe what you observe, any notable findings, and your assessment.');
        }

        const response = await fetch(`${serverUrl}${endpoint}`, {
            method: 'POST',
            mode: 'cors',
            body: formData,
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.detail || `Server error: ${response.status}`);
        }

        const data = await response.json();

        if (data.success) {
            showResult(data.analysis);
        } else {
            throw new Error('Analysis failed');
        }

    } catch (error) {
        showError(error.message || 'Failed to analyze image. Check server connection.');
    } finally {
        // Reset button state
        btnText.style.display = 'inline';
        btnLoading.style.display = 'none';
        analyzeBtn.disabled = false;
    }
}

function showResult(text) {
    const resultSection = document.getElementById('resultSection');
    const resultContent = document.getElementById('resultContent');

    resultContent.textContent = text;
    resultSection.style.display = 'block';

    // Scroll to result
    resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function hideResult() {
    document.getElementById('resultSection').style.display = 'none';
}

function showError(message) {
    const errorSection = document.getElementById('errorSection');
    const errorMessage = document.getElementById('errorMessage');

    errorMessage.textContent = message;
    errorSection.style.display = 'block';
}

function hideError() {
    document.getElementById('errorSection').style.display = 'none';
}

function copyResult() {
    const resultContent = document.getElementById('resultContent').textContent;
    navigator.clipboard.writeText(resultContent).then(() => {
        // Show brief feedback
        const btn = event.target;
        const originalText = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(() => {
            btn.textContent = originalText;
        }, 2000);
    }).catch(err => {
        showError('Failed to copy to clipboard');
    });
}
