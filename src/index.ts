import * as core from '@actions/core';
import extract from './extract';
import type ProviderBase from './providers/ProviderBase';
import { ProviderError } from './providers/ProviderBase';
import ProviderFactory, { type ProviderType } from './providers/ProviderFactory';

function getInputWithDeprecatedAlias(name: string, deprecatedName: string): string {
  return core.getInput(name, { required: false, trimWhitespace: true })
    || core.getInput(deprecatedName, { required: false, trimWhitespace: true });
}

async function run() {
  try {
    const source: string = extract(core.getInput('source'));
    const providerFactory: ProviderFactory = new ProviderFactory();
    const provider: ProviderBase = providerFactory.getProvider(
      core.getInput('provider', { required: true, trimWhitespace: true }) as ProviderType,
      getInputWithDeprecatedAlias('api-key', 'api_key'),
      getInputWithDeprecatedAlias('api-additional-parameter', 'api_additional_parameter'),
    );
    let text: string;
    try {
      text = (await provider.translate(source, core.getInput('lang')))[0];
    } catch (e) {
      if (e instanceof ProviderError) {
        text = source;
      } else {
        throw e;
      }
    }
    core.setOutput('text', text);
  } catch (e) {
    core.setFailed((<Error>e).message);
  }
}

run();
