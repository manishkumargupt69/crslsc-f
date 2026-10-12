import { MaskValuePipe } from './mask-value.pipe';

describe('MaskValuePipe', () => {
  it('create an instance', () => {
    const pipe = new MaskValuePipe();
    expect(pipe).toBeTruthy();
  });
});
