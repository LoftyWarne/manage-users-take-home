import { downloadBlob } from './download.util';

describe('downloadBlob', () => {
  let createObjectURLSpy: jasmine.Spy;
  let revokeObjectURLSpy: jasmine.Spy;
  let createElementSpy: jasmine.Spy;
  let anchor: HTMLAnchorElement;

  beforeEach(() => {
    anchor = document.createElement('a');
    spyOn(anchor, 'click');
    createElementSpy = spyOn(document, 'createElement').and.returnValue(anchor);
    createObjectURLSpy = spyOn(URL, 'createObjectURL').and.returnValue('blob:mock-url');
    revokeObjectURLSpy = spyOn(URL, 'revokeObjectURL');
  });

  it('DL-01: creates an anchor, sets href and download, clicks, then revokes the URL', () => {
    const blob = new Blob(['hello'], { type: 'text/plain' });
    downloadBlob('users-2026-04-28.csv', blob);

    expect(createElementSpy).toHaveBeenCalledWith('a');
    expect(createObjectURLSpy).toHaveBeenCalledWith(blob);
    expect(anchor.href).toContain('blob:mock-url');
    expect(anchor.download).toBe('users-2026-04-28.csv');
    expect(anchor.click).toHaveBeenCalled();
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-url');
  });
});
