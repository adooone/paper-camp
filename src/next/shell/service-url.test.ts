import { describe, expect, it } from 'vitest';
import { serviceUrl } from './service-url';

describe('serviceUrl', () => {
  it('points at the machine the service runs on', () => {
    expect(serviceUrl(5173, '', 'deimos')).toBe('http://deimos:5173');
    expect(serviceUrl(5173, 'http://neptune:4333/p/app', 'deimos')).toBe('http://neptune:5173');
  });
});
