import { describe, expect, it } from 'vitest';
import { WebBuildConfig } from '../config/web-build-config';

describe('WebBuildConfig', () => {
  it('routes API requests to the configured host before the page fallback', () => {
    expect(WebBuildConfig.redirects(' api.example.com ')).toBe(
      '/api/* https://api.example.com/api/:splat 200\n/* / 302\n',
    );
  });

  it.each(['', 'https://api.example.com', 'api.example.com/path', 'api.example.com\n/* /bad 200'])(
    'rejects missing or invalid API hostnames: %s',
    (domain) => {
      expect(() => WebBuildConfig.redirects(domain)).toThrow('VERCEL_API_DOMAIN');
    },
  );
});
