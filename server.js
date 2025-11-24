const express = require('express');
const multer = require('multer');
const fs = require('fs').promises;
const path = require('path');
const { exec } = require('child_process');
const Anthropic = require('@anthropic-ai/sdk');
const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');
const { Document, Packer, Paragraph, TextRun, AlignmentType, HeadingLevel } = require('docx');
const cheerio = require('cheerio');

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Determine the correct paths for packaged app
const isPackaged = __dirname.includes('snapshot');
const publicPath = path.join(__dirname, 'public');
const uploadsPath = isPackaged
    ? path.join(path.dirname(process.execPath), 'uploads')
    : path.join(__dirname, 'uploads');

console.log('Public path:', publicPath);
console.log('Uploads path:', uploadsPath);

// Configure multer for file uploads
const upload = multer({
    dest: uploadsPath,
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
            cb(null, true);
        } else {
            cb(new Error('Only .docx files are allowed'));
        }
    },
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB limit
    }
});

// Serve static files
app.use(express.static(publicPath));

// Shutdown endpoint
app.post('/shutdown', (req, res) => {
    console.log('Shutdown request received...');
    res.json({ message: 'Server shutting down' });
    setTimeout(() => {
        console.log('Server shutting down gracefully...');
        process.exit(0);
    }, 500);
});

// Function to fetch job description from URL
async function fetchJobDescriptionFromUrl(url) {
    try {
        console.log('Fetching job description from URL:', url);

        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const html = await response.text();
        const $ = cheerio.load(html);
        let jobDescription = '';

        // LinkedIn job description extraction
        if (url.includes('linkedin.com')) {
            // Try multiple selectors for LinkedIn
            const selectors = [
                '.show-more-less-html__markup',
                '.description__text',
                '[class*="description"]',
                '.jobs-description__content',
                '.jobs-box__html-content'
            ];

            for (const selector of selectors) {
                const element = $(selector);
                if (element.length > 0) {
                    jobDescription = element.text().trim();
                    if (jobDescription.length > 100) break;
                }
            }

            // Also try to get job title and company
            const jobTitle = $('.top-card-layout__title, .job-details-jobs-unified-top-card__job-title').text().trim();
            const company = $('.top-card-layout__second-subline, .job-details-jobs-unified-top-card__company-name').text().trim();

            if (jobTitle || company) {
                jobDescription = `Job Title: ${jobTitle}\nCompany: ${company}\n\n${jobDescription}`;
            }
        }
        // Indeed job description extraction
        else if (url.includes('indeed.com')) {
            jobDescription = $('#jobDescriptionText').text().trim();
        }
        // Greenhouse job description extraction
        else if (url.includes('greenhouse.io') || url.includes('boards.greenhouse.io')) {
            jobDescription = $('#content .application').text().trim();
        }
        // Lever job description extraction
        else if (url.includes('lever.co')) {
            jobDescription = $('.posting-headline, .posting-categories, .section-wrapper').text().trim();
        }
        // Generic fallback - try to find the main content
        else {
            const possibleSelectors = [
                'article',
                'main',
                '[role="main"]',
                '.job-description',
                '#job-description',
                '.description'
            ];

            for (const selector of possibleSelectors) {
                const element = $(selector);
                if (element.length > 0) {
                    const text = element.text().trim();
                    if (text.length > jobDescription.length) {
                        jobDescription = text;
                    }
                }
            }
        }

        if (!jobDescription || jobDescription.length < 100) {
            throw new Error('Could not extract job description from the provided URL. Please try pasting the job description directly.');
        }

        // Clean up the text
        jobDescription = jobDescription
            .replace(/\s+/g, ' ')  // Replace multiple spaces with single space
            .replace(/\n\s*\n/g, '\n')  // Remove empty lines
            .trim();

        console.log(`Successfully extracted job description (${jobDescription.length} characters)`);
        return jobDescription;

    } catch (error) {
        console.error('Error fetching job description:', error.message);
        if (error.code === 'ENOTFOUND' || error.code === 'ETIMEDOUT') {
            throw new Error('Could not connect to the URL. Please check your internet connection and try again.');
        }
        throw new Error(error.message || 'Failed to fetch job description from URL');
    }
}

// Fetch job description endpoint
app.post('/fetch-job', async (req, res) => {
    try {
        const { url } = req.body;

        if (!url || !url.trim()) {
            return res.status(400).json({ error: 'Job URL is required' });
        }

        // Validate URL
        try {
            new URL(url);
        } catch {
            return res.status(400).json({ error: 'Invalid URL format' });
        }

        const jobDescription = await fetchJobDescriptionFromUrl(url);
        res.json({ jobDescription });

    } catch (error) {
        console.error('Error in /fetch-job endpoint:', error);
        res.status(500).json({ error: error.message || 'Failed to fetch job description' });
    }
});

// Function to extract text from DOCX
async function extractTextFromDocx(filePath) {
    try {
        const content = await fs.readFile(filePath, 'binary');
        const zip = new PizZip(content);
        const doc = new Docxtemplater(zip, {
            paragraphLoop: true,
            linebreaks: true,
        });

        // Extract text from document
        const text = doc.getFullText();
        return text;
    } catch (error) {
        console.error('Error extracting text from DOCX:', error);
        throw new Error('Failed to read resume file');
    }
}

// Function to tailor resume using Claude API
async function tailorResume(resumeText, jobDescription, apiKey) {
    if (!apiKey) {
        throw new Error('Anthropic API key is required. Please provide your API key.');
    }

    // Debug API key
    console.log('API Key Debug Info:');
    console.log('  - Length:', apiKey.length);
    console.log('  - Starts with:', apiKey.substring(0, 15) + '...');
    console.log('  - Has leading whitespace?', apiKey !== apiKey.trimStart());
    console.log('  - Has trailing whitespace?', apiKey !== apiKey.trimEnd());
    console.log('  - Contains newlines?', apiKey.includes('\n'));
    console.log('  - Contains tabs?', apiKey.includes('\t'));

    const anthropic = new Anthropic({
        apiKey: apiKey
    });

    const prompt = `You are an expert resume writer and career coach. I need you to tailor a resume to match a specific job description.

Here is the CURRENT RESUME:
${resumeText}

Here is the JOB DESCRIPTION:
${jobDescription}

Please provide a tailored version of the resume that:
1. Updates the SUMMARY section to highlight relevant experience and skills that match the job requirements
2. Rewrites bullet points under each job to emphasize achievements and responsibilities that align with the job description
3. Prioritizes and reorganizes the TECHNICAL SKILLS section to showcase the most relevant skills first
4. Uses keywords and terminology from the job description naturally throughout
5. Maintains truthfulness - DO NOT add fake experience or skills
6. Keeps the same structure and formatting style
7. Maintains all company names, titles, dates, and education information exactly as they are

Please return the COMPLETE tailored resume in the EXACT SAME FORMAT as the original, maintaining the same section structure. Return ONLY the resume text, no additional commentary.`;

    try {
        console.log('Calling Claude API...');
        const message = await anthropic.messages.create({
            model: 'claude-sonnet-4-5-20250929',
            max_tokens: 4000,
            messages: [{
                role: 'user',
                content: prompt
            }]
        });

        const tailoredResume = message.content[0].text;
        console.log('Resume tailored successfully');
        return tailoredResume;
    } catch (error) {
        console.error('Error calling Claude API:', error);

        // Provide user-friendly error messages
        if (error.status === 401) {
            throw new Error('Invalid API key. Please check that you copied your Anthropic API key correctly from console.anthropic.com. It should start with "sk-ant-api03-"');
        } else if (error.status === 429) {
            throw new Error('Rate limit exceeded. Please wait a moment and try again.');
        } else if (error.status === 500) {
            throw new Error('Claude API is experiencing issues. Please try again in a moment.');
        }

        throw new Error('Failed to tailor resume: ' + error.message);
    }
}

// Function to create DOCX from text
async function createDocxFromText(text, outputPath) {
    try {
        // Split text into lines
        const lines = text.split('\n').filter(line => line.trim());

        const children = [];

        for (let line of lines) {
            const trimmedLine = line.trim();

            if (!trimmedLine) continue;

            // Check if line is a section header (all caps or known headers)
            const isHeader = /^[A-Z\s&/]+$/.test(trimmedLine) &&
                            trimmedLine.length < 50 &&
                            (trimmedLine.includes('EDUCATION') ||
                             trimmedLine.includes('EXPERIENCE') ||
                             trimmedLine.includes('TECHNICAL SKILLS') ||
                             trimmedLine.includes('SKILLS') ||
                             trimmedLine === trimmedLine.toUpperCase());

            // Check if line is a name (first line typically)
            const isName = children.length === 0 && /^[A-Z\s]+$/.test(trimmedLine);

            // Check if line starts with a bullet point or tab
            const isBullet = line.startsWith('•') || line.startsWith('\t') || line.startsWith('    ');

            if (isName) {
                // Name - large bold
                children.push(
                    new Paragraph({
                        children: [
                            new TextRun({
                                text: trimmedLine,
                                bold: true,
                                size: 28,
                            }),
                        ],
                        spacing: { after: 100 },
                    })
                );
            } else if (isHeader) {
                // Section headers - bold and slightly larger
                children.push(
                    new Paragraph({
                        children: [
                            new TextRun({
                                text: trimmedLine,
                                bold: true,
                                size: 22,
                            }),
                        ],
                        spacing: { before: 200, after: 100 },
                        border: {
                            bottom: {
                                color: "000000",
                                space: 1,
                                value: "single",
                                size: 6,
                            },
                        },
                    })
                );
            } else if (isBullet) {
                // Bullet points
                const bulletText = trimmedLine.replace(/^[•\-\*]\s*/, '');
                children.push(
                    new Paragraph({
                        children: [
                            new TextRun({
                                text: '• ' + bulletText,
                            }),
                        ],
                        spacing: { after: 80 },
                        indent: { left: 360 },
                    })
                );
            } else {
                // Regular text
                const isBold = /^[A-Z]/.test(trimmedLine) && trimmedLine.includes(':');
                children.push(
                    new Paragraph({
                        children: [
                            new TextRun({
                                text: trimmedLine,
                                bold: isBold,
                            }),
                        ],
                        spacing: { after: 80 },
                    })
                );
            }
        }

        const doc = new Document({
            sections: [{
                properties: {},
                children: children,
            }],
        });

        const buffer = await Packer.toBuffer(doc);
        await fs.writeFile(outputPath, buffer);
        console.log('DOCX file created successfully');
    } catch (error) {
        console.error('Error creating DOCX:', error);
        throw new Error('Failed to create Word document');
    }
}

// Tailor resume endpoint
app.post('/tailor', upload.single('resume'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Resume file is required' });
        }

        let { jobDescription, jobUrl, apiKey } = req.body;

        if (!apiKey || !apiKey.trim()) {
            await fs.unlink(req.file.path).catch(console.error);
            return res.status(400).json({ error: 'Anthropic API key is required' });
        }

        // IMPORTANT: Trim the API key to remove any whitespace
        apiKey = apiKey.trim();
        if (jobDescription) jobDescription = jobDescription.trim();
        if (jobUrl) jobUrl = jobUrl.trim();

        console.log('Processing resume...');

        // Get job description either from text or URL
        let finalJobDescription = '';

        if (jobUrl) {
            console.log('Fetching job description from URL...');
            try {
                finalJobDescription = await fetchJobDescriptionFromUrl(jobUrl);
            } catch (error) {
                await fs.unlink(req.file.path).catch(console.error);
                return res.status(400).json({ error: error.message });
            }
        } else if (jobDescription) {
            finalJobDescription = jobDescription;
        } else {
            await fs.unlink(req.file.path).catch(console.error);
            return res.status(400).json({ error: 'Job description or job URL is required' });
        }

        // Extract text from uploaded resume
        const resumeText = await extractTextFromDocx(req.file.path);
        console.log('Resume text extracted, length:', resumeText.length);

        // Tailor resume using Claude API
        const tailoredResumeText = await tailorResume(resumeText, finalJobDescription, apiKey);

        // Create new DOCX file
        const outputPath = path.join(uploadsPath, `tailored-${Date.now()}.docx`);
        await createDocxFromText(tailoredResumeText, outputPath);

        // Clean up uploaded file
        await fs.unlink(req.file.path).catch(console.error);

        console.log('Resume tailored successfully');

        // Send the tailored resume
        res.download(outputPath, 'Tailored_Resume.docx', async (err) => {
            // Clean up the generated file after sending
            await fs.unlink(outputPath).catch(console.error);
            if (err) {
                console.error('Error sending file:', err);
            }
        });

    } catch (error) {
        console.error('Error tailoring resume:', error);

        // Clean up files on error
        if (req.file) {
            await fs.unlink(req.file.path).catch(console.error);
        }

        res.status(500).json({ error: error.message || 'Failed to tailor resume' });
    }
});

// Create uploads directory if it doesn't exist
async function ensureUploadsDir() {
    try {
        await fs.access(uploadsPath);
    } catch {
        await fs.mkdir(uploadsPath, { recursive: true });
        console.log('Created uploads directory');
    }
}

// Function to open browser
function openBrowser(url) {
    const platform = process.platform;
    let command;

    switch (platform) {
        case 'darwin':
            command = `open ${url}`;
            break;
        case 'win32':
            command = `start ${url}`;
            break;
        default:
            command = `xdg-open ${url}`;
    }

    exec(command, (error) => {
        if (error) {
            console.error('Failed to open browser:', error);
        }
    });
}

// Start server
ensureUploadsDir().then(() => {
    app.listen(PORT, () => {
        console.log(`\n🎯 Resume Tailor is running!`);
        console.log(`\n📝 Opening browser at: http://localhost:${PORT}`);
        console.log(`\n   Upload your resume and paste the job description to get started.\n`);

        // Open browser automatically after a short delay
        setTimeout(() => {
            openBrowser(`http://localhost:${PORT}`);
        }, 1000);
    });
});
