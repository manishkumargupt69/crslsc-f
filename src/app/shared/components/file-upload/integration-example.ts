// Integration example for booking-request-create.component.ts

// 1. Add these imports to your booking-request-create.component.ts
import { FileUploadComponent, FileUploadConfig, UploadedFile } from '../../shared/components/file-upload';

// 2. Add FileUploadComponent to your component imports
@Component({
  // ... existing config
  imports: [
    // ... existing imports
    FileUploadComponent
  ]
})

// 3. Add these properties to your component class
export class BookingRequestCreateComponent {
  // ... existing properties

  // Document upload configuration
  documentUploadConfig: FileUploadConfig = {
    multiple: true,
    accept: '.pdf,.doc,.docx,.jpg,.jpeg,.png,.xlsx,.xls',
    maxFileSize: 10000000, // 10MB
    maxFiles: 10,
    referenceType: 'BOOKING_REQUEST',
    documentType: 'SUPPORTING',
    referenceId: '', // Will be set when booking is created
    showPreview: true,
    showProgress: true,
    autoUpload: false
  };

  // Document upload handlers
  onDocumentsChange(files: UploadedFile[]) {
    // Update your form with document references
    const documentReferences = files.map(file => ({
      fileName: file.fileName,
      fileSize: file.fileSize,
      fileType: file.fileType,
      gcsPath: file.gcsPath,
      signedUrl: file.signedUrl,
      isUploaded: file.isUploaded
    }));

    this.bookingForm.patchValue({
      documents: documentReferences
    });
  }

  onDocumentsUploadComplete(files: UploadedFile[]) {

    // You can show a success message or update UI
  }

  onDocumentsUploadError(error: any) {

    // You can show an error message
  }

  // Method to upload all documents when saving booking
  uploadAllDocuments(): Promise<UploadedFile[]> {
    return new Promise((resolve, reject) => {
      // This would trigger upload for all files that haven't been uploaded yet
      // Implementation depends on your specific needs
      resolve([]);
    });
  }
}
