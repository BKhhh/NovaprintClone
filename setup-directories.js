// scripts/setup-directories.js
// Run this script to set up the required directory structure for local file storage

import { mkdir } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Define directory structure
const directories = [
  'uploads',
  'uploads/3d-files',
  'uploads/3d-files/completed',
  'uploads/3d-files/temp',
  'uploads/3d-files/trash'
];

async function setupDirectories() {
  console.log('Setting up directory structure for 3D file storage...');
  
  const projectRoot = path.join(__dirname, '..');
  
  for (const dir of directories) {
    const fullPath = path.join(projectRoot, dir);
    
    try {
      await mkdir(fullPath, { recursive: true });
      console.log(`✅ Created directory: ${dir}`);
    } catch (error) {
      if (error.code === 'EEXIST') {
        console.log(`📁 Directory already exists: ${dir}`);
      } else {
        console.error(`❌ Failed to create directory ${dir}:`, error.message);
      }
    }
  }
  
  // Create .gitkeep files to ensure directories are tracked in git
  const gitkeepFiles = [
    'uploads/.gitkeep',
    'uploads/3d-files/.gitkeep',
    'uploads/3d-files/completed/.gitkeep',
    'uploads/3d-files/temp/.gitkeep',
    'uploads/3d-files/trash/.gitkeep'
  ];
  
  console.log('\nCreating .gitkeep files...');
  
  for (const gitkeepFile of gitkeepFiles) {
    const fullPath = path.join(projectRoot, gitkeepFile);
    
    try {
      const { writeFile } = await import('fs/promises');
      await writeFile(fullPath, '# This file ensures the directory is tracked in git\n');
      console.log(`✅ Created .gitkeep: ${gitkeepFile}`);
    } catch (error) {
      console.error(`❌ Failed to create .gitkeep ${gitkeepFile}:`, error.message);
    }
  }
  
  // Create a README file for the uploads directory
  const readmeContent = `# 3D File Uploads Directory

This directory contains uploaded 3D files for the Shopify 3D printing app.

## Directory Structure

- \`3d-files/\` - Active uploaded files
- \`3d-files/completed/\` - Files from completed orders
- \`3d-files/temp/\` - Temporary files during upload
- \`3d-files/trash/\` - Deleted files (kept for recovery)

## File Management

- Files are automatically organized by status
- Completed orders move files to the \`completed\` folder
- Deleted orders move files to the \`trash\` folder
- Regular cleanup should be performed on the \`trash\` folder

## Security Notes

- This directory should not be publicly accessible
- Files contain customer data and should be handled securely
- Consider implementing access logs for compliance

## Backup Recommendations

- Regular backups of active files are recommended
- Consider automated cleanup of old completed/trash files
- Monitor disk space usage regularly
`;
  
  try {
    const { writeFile } = await import('fs/promises');
    await writeFile(path.join(projectRoot, 'uploads', 'README.md'), readmeContent);
    console.log('✅ Created uploads README.md');
  } catch (error) {
    console.error('❌ Failed to create README.md:', error.message);
  }
  
  console.log('\n🎉 Directory setup complete!');
  console.log('\nNext steps:');
  console.log('1. Add the new API routes to your Remix app');
  console.log('2. Update your 3D customizer with the new upload functionality');
  console.log('3. Update your view-order page with local download functionality');
  console.log('4. Test file upload and download functionality');
  console.log('5. Configure proper file permissions and security');
}

// Run the setup
setupDirectories().catch(console.error);