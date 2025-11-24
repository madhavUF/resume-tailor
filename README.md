# Resume Tailor

An AI-powered resume tailoring tool that customizes your resume to match specific job descriptions using Claude AI.

## Features

- **Upload Resume**: Upload your resume in .docx format
- **Job Description Input**: Two options:
  - **Paste Description**: Copy and paste the job description directly
  - **Provide URL**: Provide a link to the job posting (LinkedIn, Indeed, Greenhouse, Lever, etc.)
- **AI-Powered Tailoring**: Uses Claude Sonnet 4.5 to intelligently tailor your resume
- **Download Result**: Get your tailored resume as a .docx file

## What Gets Tailored

The tool intelligently updates:
1. **Professional Summary**: Highlights relevant experience matching the job
2. **Job Experience Bullets**: Emphasizes achievements aligned with job requirements
3. **Technical Skills**: Prioritizes relevant skills for the position
4. **Keywords**: Naturally incorporates terminology from the job description

**Important**: The tool never adds false information - it only reorganizes and emphasizes existing content from your resume.

## How to Use

### Running from Source

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the application:
   ```bash
   npm start
   ```

3. The app will automatically open in your browser at `http://localhost:3000`

### Running the Executable

Double-click the `Resume-Tailor` executable in the `dist` folder. It will automatically open your browser.

## Usage Steps

1. **Enter API Key**: Get your Anthropic API key from [console.anthropic.com](https://console.anthropic.com/)

2. **Upload Resume**: Drag and drop or click to browse for your .docx resume file

3. **Provide Job Description**: Choose either:
   - **Paste**: Copy the job description text directly
   - **URL**: Paste the job posting URL (supports LinkedIn, Indeed, and other job boards)

4. **Click "Tailor My Resume"**: Wait 30-60 seconds while Claude tailors your resume

5. **Download**: Your tailored resume will automatically download as `Tailored_Resume.docx`

## Supported Job Boards for URL Input

- LinkedIn Jobs
- Indeed
- Greenhouse
- Lever
- Most other job posting websites

## Requirements

- macOS (ARM64)
- Internet connection
- Anthropic API key
- Resume in .docx format

## Cost

The tool uses the Claude Sonnet 4.5 API. Each resume tailoring costs approximately $0.05-0.15 depending on resume and job description length.

## Project Structure

```
resume-tailor/
├── server.js           # Express server with AI integration
├── public/
│   ├── index.html     # Web UI
│   └── app.js         # Client-side JavaScript
├── dist/              # Built executable
│   └── Resume-Tailor  # Mac executable
└── uploads/           # Temporary file storage
```

## Building from Source

To build a new executable:

```bash
npm run build
```

The executable will be created in the `dist` folder.

## Privacy & Security

- Your API key is only used for the current session and is never stored
- Resume files are processed locally and deleted after tailoring
- Job URLs are fetched directly by the application
- No data is sent to third parties except Anthropic's Claude API

## Troubleshooting

**Server won't start:**
- Make sure port 3000 is not in use
- Try running `npm install` again

**Can't extract job description from URL:**
- Some job boards require authentication or have anti-scraping protection
- Try copying and pasting the job description instead

**Resume tailoring fails:**
- Verify your API key is correct
- Check that your resume is in .docx format (not .doc)
- Ensure the job description is substantive (at least 100 characters)

## License

MIT

## Author

Created to help streamline the job application process by intelligently tailoring resumes to match job requirements.
