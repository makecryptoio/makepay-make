import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const forbidden = [
  new RegExp(['j', 'o', 'z', 'e', 'f'].join(''), 'i'),
  new RegExp(['o', 'r', 'a', 'n', 'g', 'e', 'b', 't', 'c'].join(''), 'i')
];
const requiredModules = [
  'createPaymentLink',
  'createCustomer',
  'createBookkeepingInvoice',
  'createInvoicePaymentLink',
  'getPaymentLink',
  'watchPaymentLinks',
  'watchWebhookRequests',
  'makeApiCall'
];

const fail = (message) => {
  console.error(message);
  process.exitCode = 1;
};

const readJson = (relativePath) => {
  const fullPath = join(root, relativePath);
  try {
    return JSON.parse(readFileSync(fullPath, 'utf8'));
  } catch (error) {
    fail(`${relativePath}: ${error.message}`);
    return undefined;
  }
};

const walk = (directory) => {
  const entries = readdirSync(directory);
  return entries.flatMap((entry) => {
    const fullPath = join(directory, entry);
    if (entry === '.git' || entry === 'node_modules') {
      return [];
    }
    return statSync(fullPath).isDirectory() ? walk(fullPath) : [fullPath];
  });
};

for (const fullPath of walk(root)) {
  const text = readFileSync(fullPath, 'utf8');
  for (const pattern of forbidden) {
    if (pattern.test(text)) {
      fail(`${fullPath.replace(root, '')}: contains forbidden identifier ${pattern}`);
    }
  }
  if (fullPath.endsWith('.json')) {
    try {
      JSON.parse(text);
    } catch (error) {
      fail(`${fullPath.replace(root, '')}: invalid JSON: ${error.message}`);
    }
  }
}

const manifest = readJson('makecomapp.json');

if (manifest) {
  if (manifest.fileVersion !== 1) {
    fail('makecomapp.json: fileVersion must be 1');
  }

  const referencedFiles = [];
  for (const value of Object.values(manifest.generalCodeFiles ?? {})) {
    if (value) {
      referencedFiles.push(value);
    }
  }

  const connections = manifest.components?.connection ?? {};
  if (!connections['makepay-api-key']) {
    fail('makecomapp.json: missing makepay-api-key connection');
  }

  for (const [name, connection] of Object.entries(connections)) {
    for (const value of Object.values(connection.codeFiles ?? {})) {
      if (value) {
        referencedFiles.push(value);
      }
    }
    if (connection.connectionType !== 'basic') {
      fail(`makecomapp.json: connection ${name} must be basic`);
    }
  }

  const modules = manifest.components?.module ?? {};
  for (const name of requiredModules) {
    if (!modules[name]) {
      fail(`makecomapp.json: missing module ${name}`);
    }
  }

  for (const [name, module] of Object.entries(modules)) {
    if (module.connection !== 'makepay-api-key') {
      fail(`makecomapp.json: module ${name} must use makepay-api-key`);
    }
    for (const value of Object.values(module.codeFiles ?? {})) {
      if (value) {
        referencedFiles.push(value);
      }
    }
  }

  for (const relativePath of referencedFiles) {
    if (!existsSync(join(root, relativePath))) {
      fail(`makecomapp.json: referenced file does not exist: ${relativePath}`);
    }
  }
}

const base = readJson('src/base.iml.json');
const connectionCommunication = readJson('src/connections/api-key/communication.iml.json');

const hasSanitizePath = (component, path) => component?.log?.sanitize?.includes(path);

if (!hasSanitizePath(base, 'request.headers.`X-MakeCrypto-Key-Secret`')) {
  fail('src/base.iml.json: missing key secret sanitization');
}

if (!hasSanitizePath(connectionCommunication, 'request.headers.`X-MakeCrypto-Key-Secret`')) {
  fail('src/connections/api-key/communication.iml.json: missing key secret sanitization');
}

for (const moduleName of requiredModules) {
  const slug = moduleName.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
  const dir = moduleName === 'makeApiCall' ? 'make-api-call' : slug;
  const communication = readJson(`src/modules/${dir}/communication.iml.json`);
  const params = readJson(`src/modules/${dir}/parameters.iml.json`);
  const output = readJson(`src/modules/${dir}/interface.iml.json`);
  const samples = readJson(`src/modules/${dir}/samples.iml.json`);

  if (!communication?.response?.output && !Array.isArray(communication)) {
    fail(`${dir}: communication must define response.output or multiple requests`);
  }
  if (!Array.isArray(params)) {
    fail(`${dir}: parameters must be an array`);
  }
  if (!Array.isArray(output)) {
    fail(`${dir}: interface must be an array`);
  }
  if (typeof samples !== 'object' || Array.isArray(samples)) {
    fail(`${dir}: samples must be an object`);
  }
}

if (process.exitCode) {
  process.exit(process.exitCode);
}

console.log('MakePay Make.com app package is valid.');
