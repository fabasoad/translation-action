import { vi, describe, it, expect, beforeEach } from 'vitest';

const flushPromises = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

describe('run', () => {
  beforeEach(() => {
    vi.resetModules();
  })

  it('translates text and sets output', async () => {
    const mockSetOutput = vi.fn();
    const mockSetFailed = vi.fn();
    const mockTranslate = vi.fn().mockResolvedValue(['translated text']);
    const mockGetProvider = vi.fn().mockReturnValue({ translate: mockTranslate });

    vi.doMock('@actions/core', () => ({
      getInput: vi.fn().mockReturnValue('test'),
      setOutput: mockSetOutput,
      setFailed: mockSetFailed,
    }));
    vi.doMock('../extract', () => ({
      default: vi.fn().mockReturnValue('source text'),
    }));
    vi.doMock('../providers/ProviderFactory', () => ({
      // biome-ignore lint/suspicious/noExplicitAny: Required for mocking
      default: vi.fn().mockImplementation(class { getProvider = mockGetProvider; } as any),
    }));
    vi.doMock('../providers/ProviderBase', async () => vi.importActual('../providers/ProviderBase'));

    await import('../index');
    await flushPromises();

    expect(mockSetOutput).toHaveBeenCalledWith('text', 'translated text');
  })

  it('sets output to source text when ProviderError is thrown', async () => {
    vi.doMock('../providers/ProviderBase', async () => vi.importActual('../providers/ProviderBase'));
    const { ProviderError } = await vi.importActual('../providers/ProviderBase') as typeof import('../providers/ProviderBase');

    const mockSetOutput = vi.fn();
    const mockSetFailed = vi.fn();
    const mockTranslate = vi.fn().mockRejectedValue(new ProviderError(429, 'Rate limited'));
    const mockGetProvider = vi.fn().mockReturnValue({ translate: mockTranslate });

    vi.doMock('@actions/core', () => ({
      getInput: vi.fn().mockReturnValue('test'),
      setOutput: mockSetOutput,
      setFailed: mockSetFailed,
    }));
    vi.doMock('../extract', () => ({
      default: vi.fn().mockReturnValue('source text'),
    }));
    vi.doMock('../providers/ProviderFactory', () => ({
      // biome-ignore lint/suspicious/noExplicitAny: Required for mocking
      default: vi.fn().mockImplementation(class { getProvider = mockGetProvider; } as any),
    }));

    await import('../index');
    await flushPromises();

    expect(mockSetOutput).toHaveBeenCalledWith('text', 'source text');
  })

  it('calls setFailed when a non-ProviderError is thrown from translate', async () => {
    const mockSetFailed = vi.fn();
    const mockTranslate = vi.fn().mockRejectedValue(new Error('Network error'));
    const mockGetProvider = vi.fn().mockReturnValue({ translate: mockTranslate });

    vi.doMock('@actions/core', () => ({
      getInput: vi.fn().mockReturnValue('test'),
      setOutput: vi.fn(),
      setFailed: mockSetFailed,
    }));
    vi.doMock('../extract', () => ({
      default: vi.fn().mockReturnValue('source text'),
    }));
    vi.doMock('../providers/ProviderFactory', () => ({
      // biome-ignore lint/suspicious/noExplicitAny: Required for mocking
      default: vi.fn().mockImplementation(class { getProvider = mockGetProvider; } as any),
    }));
    vi.doMock('../providers/ProviderBase', async () => vi.importActual('../providers/ProviderBase'));

    await import('../index');
    await flushPromises();

    expect(mockSetFailed).toHaveBeenCalledWith('Network error');
  })

  it('calls setFailed when getProvider throws', async () => {
    const mockSetFailed = vi.fn();
    const mockGetProvider = vi.fn().mockImplementation(() => {
      throw new Error('Unsupported provider');
    });

    vi.doMock('@actions/core', () => ({
      getInput: vi.fn().mockReturnValue('test'),
      setOutput: vi.fn(),
      setFailed: mockSetFailed,
    }));
    vi.doMock('../extract', () => ({
      default: vi.fn().mockReturnValue('source text'),
    }));
    vi.doMock('../providers/ProviderFactory', () => ({
      // biome-ignore lint/suspicious/noExplicitAny: Required for mocking
      default: vi.fn().mockImplementation(class { getProvider = mockGetProvider; } as any),
    }));
    vi.doMock('../providers/ProviderBase', async () => vi.importActual('../providers/ProviderBase'));

    await import('../index');
    await flushPromises();

    expect(mockSetFailed).toHaveBeenCalledWith('Unsupported provider');
  })

  it.each([
    [
      'falls back to deprecated snake_case inputs',
      {
        'api-key': '',
        'api-additional-parameter': '',
        'api_key': 'snake-key', // pragma: allowlist secret
        'api_additional_parameter': 'snake-param',
      },
      'snake-key', // pragma: allowlist secret
      'snake-param',
    ],
    [
      'prefers kebab-case inputs over deprecated snake_case ones',
      {
        'api-key': 'kebab-key', // pragma: allowlist secret
        'api-additional-parameter': 'kebab-param',
        'api_key': 'snake-key', // pragma: allowlist secret
        'api_additional_parameter': 'snake-param',
      },
      'kebab-key', // pragma: allowlist secret
      'kebab-param',
    ],
  ])('%s', async (_name, inputs, expectedApiKey, expectedApiAdditionalParameter) => {
    const mockTranslate = vi.fn().mockResolvedValue(['translated text']);
    const mockGetProvider = vi.fn().mockReturnValue({ translate: mockTranslate });
    const values: Record<string, string> = {
      source: 'Love',
      provider: 'deepl',
      lang: 'en-uk',
      ...inputs,
    };

    vi.doMock('@actions/core', () => ({
      getInput: vi.fn().mockImplementation((name: string) => values[name] ?? ''),
      setOutput: vi.fn(),
      setFailed: vi.fn(),
    }));
    vi.doMock('../extract', () => ({
      default: vi.fn().mockReturnValue('source text'),
    }));
    vi.doMock('../providers/ProviderFactory', () => ({
      // biome-ignore lint/suspicious/noExplicitAny: Required for mocking
      default: vi.fn().mockImplementation(class { getProvider = mockGetProvider; } as any),
    }));
    vi.doMock('../providers/ProviderBase', async () => vi.importActual('../providers/ProviderBase'));

    await import('../index');
    await flushPromises();

    expect(mockGetProvider).toHaveBeenCalledWith(
      'deepl', expectedApiKey, expectedApiAdditionalParameter,
    );
  })
})
