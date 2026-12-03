// Local EVM for contract tests only. Contracts are compiled by scripts/compile.cjs
// (bundled solc 0.8.20), so Hardhat never downloads a compiler.
require('@nomicfoundation/hardhat-ethers');
require('@nomicfoundation/hardhat-chai-matchers');

module.exports = {
  solidity: '0.8.20',
  paths: { sources: './test/.no-sources', tests: './test' },
  networks: { hardhat: { hardfork: 'cancun' } },
};
