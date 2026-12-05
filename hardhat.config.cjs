// Local EVM for contract tests only. Contracts are compiled by scripts/compile.cjs
// (bundled solc 0.8.20), so Hardhat never downloads a compiler.
require('@nomicfoundation/hardhat-ethers');
require('@nomicfoundation/hardhat-chai-matchers');

module.exports = {
  solidity: '0.8.20',
  paths: { sources: './test/.no-sources', tests: './test' },
  // chainId 43113 lets `npm run chain` stand in for Fuji (deploy.py / the agent use FUJI_RPC_URL).
  networks: { hardhat: { hardfork: 'cancun', chainId: 43113 } },
};
