import { PDFDocument } from 'pdf-lib';
import { I18nService } from '../../../core/i18n';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PdfRedactionComponent } from './pdf-redaction.component';
import { createSensitiveTestPdfBuffer } from './test-fixtures';

describe('PdfRedactionComponent (Seam 2: UI, Signals, Redactions & Privacy Boundary)', () => {
  let fixture: ComponentFixture<PdfRedactionComponent>;
  let component: PdfRedactionComponent;
  let createObjectURLSpy: ReturnType<typeof vi.spyOn>;
  let revokeObjectURLSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    let counter = 0;
    createObjectURLSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => `blob:http://localhost/pdf-redacted-${++counter}`);
    revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    await TestBed.configureTestingModule({
      imports: [PdfRedactionComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    await TestBed.inject(I18nService).loadEnglishTools('pdfRedaction');
    fixture = TestBed.createComponent(PdfRedactionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should display initial empty dropzone state with privacy badge', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(component.loadedDocument()).toBeNull();
    expect(compiled.textContent).toContain('PDF Redaction & Anonymizer');
    expect(compiled.textContent).toContain('100% In-Browser');
    expect(compiled.querySelector('app-dropzone')).toBeTruthy();
    const fileInput = compiled.querySelector('input[type="file"]');
    expect(fileInput?.getAttribute('accept')).toBe('.pdf,application/pdf');
  });

  it('should load a dropped PDF and initialize viewer on page 1', async () => {
    const buffer = await createSensitiveTestPdfBuffer();
    const mockFile = new File([buffer], 'tax-form.pdf', { type: 'application/pdf' });

    await component.onFileDropped(mockFile);
    fixture.detectChanges();

    expect(component.loadedDocument()).not.toBeNull();
    expect(component.loadedDocument()?.name).toBe('tax-form.pdf');
    expect(component.loadedDocument()?.pageCount).toBe(1);
    expect(component.currentPageIndex()).toBe(0);

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('tax-form.pdf');
    expect(compiled.textContent).toContain('Page');
    expect(compiled.textContent).toContain('of 1');
  });

  it('should display friendly error on empty 0-byte PDF file', async () => {
    const emptyFile = new File([], 'empty.pdf', { type: 'application/pdf' });
    await component.onFileDropped(emptyFile);
    fixture.detectChanges();

    expect(component.loadedDocument()).toBeNull();
    expect(component.errorMessage()).toBe('The selected PDF file is empty.');
    expect(component.isProcessing()).toBe(false);
  });

  it('should display error message when dropzone rejects oversized file', () => {
    component.onFileRejected('File "huge.pdf" exceeds the maximum size limit of 100MB.');
    fixture.detectChanges();

    expect(component.errorMessage()).toContain('exceeds the maximum size limit');
  });

  it('should toggle between blackout and whiteout tools', () => {
    expect(component.activeTool()).toBe('black');
    component.setActiveTool('white');
    expect(component.activeTool()).toBe('white');
    component.setActiveTool('black');
    expect(component.activeTool()).toBe('black');
  });

  it('should add redaction boxes to current page', async () => {
    const buffer = await createSensitiveTestPdfBuffer();
    const mockFile = new File([buffer], 'tax-form.pdf', { type: 'application/pdf' });
    await component.onFileDropped(mockFile);

    component.addRedactionBox({
      x: 50,
      y: 700,
      width: 200,
      height: 30,
      color: 'black',
    });

    const currentPageBoxes = component.currentPageRedactions();
    expect(currentPageBoxes).toHaveLength(1);
    expect(currentPageBoxes[0].color).toBe('black');
    expect(currentPageBoxes[0].width).toBe(200);
    expect(component.totalRedactionCount()).toBe(1);
  });

  it('should undo and redo redactions on the current page and clear redo on new box', async () => {
    const buffer = await createSensitiveTestPdfBuffer();
    const mockFile = new File([buffer], 'tax-form.pdf', { type: 'application/pdf' });
    await component.onFileDropped(mockFile);

    component.addRedactionBox({ x: 50, y: 700, width: 200, height: 30, color: 'black' });
    component.addRedactionBox({ x: 50, y: 650, width: 150, height: 25, color: 'white' });
    expect(component.currentPageRedactions()).toHaveLength(2);
    expect(component.canRedo()).toBe(false);

    component.undoRedaction();
    expect(component.currentPageRedactions()).toHaveLength(1);
    expect(component.currentPageRedactions()[0].color).toBe('black');
    expect(component.canRedo()).toBe(true);

    component.redoRedaction();
    expect(component.currentPageRedactions()).toHaveLength(2);
    expect(component.currentPageRedactions()[1].color).toBe('white');
    expect(component.canRedo()).toBe(false);

    component.undoRedaction();
    expect(component.canRedo()).toBe(true);
    component.addRedactionBox({ x: 10, y: 10, width: 50, height: 20, color: 'black' });
    expect(component.canRedo()).toBe(false);
  });

  it('should remove an individual redaction box by id', async () => {
    const buffer = await createSensitiveTestPdfBuffer();
    const mockFile = new File([buffer], 'tax-form.pdf', { type: 'application/pdf' });
    await component.onFileDropped(mockFile);

    component.addRedactionBox({ x: 50, y: 700, width: 200, height: 30, color: 'black' });
    component.addRedactionBox({ x: 50, y: 650, width: 150, height: 25, color: 'white' });
    const firstId = component.currentPageRedactions()[0].id;

    component.removeRedactionBox(firstId);
    expect(component.currentPageRedactions()).toHaveLength(1);
    expect(component.currentPageRedactions()[0].color).toBe('white');
  });

  it('should clear all redaction boxes on the current page', async () => {
    const buffer = await createSensitiveTestPdfBuffer();
    const mockFile = new File([buffer], 'tax-form.pdf', { type: 'application/pdf' });
    await component.onFileDropped(mockFile);

    component.addRedactionBox({ x: 50, y: 700, width: 200, height: 30, color: 'black' });
    component.addRedactionBox({ x: 50, y: 650, width: 150, height: 25, color: 'white' });
    expect(component.currentPageRedactions()).toHaveLength(2);

    component.clearCurrentPageRedactions();
    expect(component.currentPageRedactions()).toHaveLength(0);
  });

  it('should clear all redaction boxes across multiple pages', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([600, 800]);
    pdf.addPage([600, 800]);
    const bytes = await pdf.save();
    await component.onFileDropped(
      new File([bytes.buffer as ArrayBuffer], 'two-page.pdf', { type: 'application/pdf' })
    );

    component.addRedactionBox({ x: 10, y: 10, width: 100, height: 20, color: 'black' });
    await component.goToPage(1);
    component.addRedactionBox({ x: 20, y: 20, width: 120, height: 20, color: 'white' });
    expect(component.totalRedactionCount()).toBe(2);

    component.clearAllRedactions();
    expect(component.totalRedactionCount()).toBe(0);
    expect(component.currentPageRedactions()).toHaveLength(0);
  });

  it('should toggle pan mode and handle keyboard shortcuts safely', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([600, 800]);
    pdf.addPage([600, 800]);
    const bytes = await pdf.save();
    await component.onFileDropped(
      new File([bytes.buffer as ArrayBuffer], 'shortcuts.pdf', { type: 'application/pdf' })
    );

    component.setInteractionMode('pan');
    expect(component.interactionMode()).toBe('pan');
    component.addRedactionBox({ x: 10, y: 10, width: 50, height: 20, color: 'black' });

    component.onKeyDown(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    expect(component.currentPageRedactions()).toHaveLength(0);

    component.onKeyDown(
      new KeyboardEvent('keydown', { key: 'Z', ctrlKey: true, shiftKey: true })
    );
    expect(component.currentPageRedactions()).toHaveLength(1);

    component.onKeyDown(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(component.currentPageIndex()).toBe(1);

    component.onKeyDown(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    expect(component.currentPageIndex()).toBe(0);
  });

  it('should reset document to null and clear state', async () => {
    const buffer = await createSensitiveTestPdfBuffer();
    const mockFile = new File([buffer], 'tax-form.pdf', { type: 'application/pdf' });
    await component.onFileDropped(mockFile);
    component.addRedactionBox({ x: 50, y: 700, width: 200, height: 30, color: 'black' });

    component.resetDocument();
    expect(component.loadedDocument()).toBeNull();
    expect(component.totalRedactionCount()).toBe(0);
    expect(component.canRedo()).toBe(false);
    expect(component.interactionMode()).toBe('draw');
  });

  it('blocks download and reports an error when raster rendering is unavailable', async () => {
    const buffer = await createSensitiveTestPdfBuffer();
    const mockFile = new File([buffer], 'tax-form.pdf', { type: 'application/pdf' });
    await component.onFileDropped(mockFile);

    component.addRedactionBox({ x: 50, y: 700, width: 200, height: 30, color: 'black' });

    await component.downloadSanitizedPdf();

    expect(createObjectURLSpy).not.toHaveBeenCalled();
    expect(revokeObjectURLSpy).not.toHaveBeenCalled();
    expect(component.errorMessage()).toBeTruthy();
  });

  it('should adjust zoom levels within boundaries and reset with fitZoom', () => {
    expect(component.zoomLevel()).toBe(1.0);
    component.zoomIn();
    expect(component.zoomLevel()).toBe(1.25);
    component.zoomIn();
    expect(component.zoomLevel()).toBe(1.5);
    component.zoomOut();
    expect(component.zoomLevel()).toBe(1.25);
    component.fitZoom();
    expect(component.zoomLevel()).toBe(1.0);
  });

  it('should navigate between document pages safely', async () => {
    const buffer = await createSensitiveTestPdfBuffer();
    const mockFile = new File([buffer], 'tax-form.pdf', { type: 'application/pdf' });
    await component.onFileDropped(mockFile);

    expect(component.currentPageIndex()).toBe(0);
    await component.goToPage(1); // Page 1 is out of bounds for 1-page doc
    expect(component.currentPageIndex()).toBe(0);
  });

  it('should execute processing with ZERO network calls (Privacy Verification)', async () => {
    const fetchSpy = vi.spyOn(window, 'fetch');
    const xhrSpy = vi.spyOn(XMLHttpRequest.prototype, 'open');

    const buffer = await createSensitiveTestPdfBuffer();
    const mockFile = new File([buffer], 'secret.pdf', { type: 'application/pdf' });

    await component.onFilesSelected([mockFile]);
    component.addRedactionBox({ x: 10, y: 10, width: 100, height: 50, color: 'black' });
    await component.downloadSanitizedPdf();

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(xhrSpy).not.toHaveBeenCalled();
  });

  it('should catch corrupt non-PDF upload, prevent unhandled rejection, and display error banner', async () => {
    const corruptFile = new File([new Uint8Array([1, 2, 3, 4, 5])], 'invalid.pdf', {
      type: 'application/pdf',
    });

    await component.onFileDropped(corruptFile);
    fixture.detectChanges();

    expect(component.isProcessing()).toBe(false);
    expect(component.loadedDocument()).toBeNull();
    expect(component.errorMessage()).toBe(
      'The selected file is not a valid or supported PDF document.'
    );
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain(component.errorMessage()!);
  });
});
