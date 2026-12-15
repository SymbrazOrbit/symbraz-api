import { corsOrigin, CORS_ALLOWED_ORIGINS } from './cors.config';

describe('CORS allowlist', () => {
  it('allows listed origins and requests without an Origin header', () => {
    const allowed = jest.fn();
    const missingOrigin = jest.fn();

    corsOrigin(CORS_ALLOWED_ORIGINS[0], allowed);
    corsOrigin(undefined, missingOrigin);

    expect(allowed).toHaveBeenCalledWith(null, true);
    expect(missingOrigin).toHaveBeenCalledWith(null, true);
  });

  it('rejects origins outside the allowlist', () => {
    const callback = jest.fn();

    corsOrigin('https://evil.example', callback);

    expect(callback).toHaveBeenCalledTimes(1);
    const [error, allow] = callback.mock.calls[0] as [Error, boolean?];
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toContain('Not allowed by CORS');
    expect(allow).toBeUndefined();
  });
});
