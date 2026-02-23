import { Client, AccountId, PrivateKey } from '@hashgraph/sdk';

const operatorId = AccountId.fromString(process.env.HEDERA_ACCOUNT_ID!);
const operatorKey = PrivateKey.fromString(process.env.HEDERA_PRIVATE_KEY!);

const client = 
  process.env.HEDERA_NETWORK === 'testnet'
    ? Client.forTestnet()
    : Client.forMainnet();

client.setOperator(operatorId, operatorKey);

console.log('✅ Hedera client initialized:', process.env.HEDERA_NETWORK);

export { client, operatorId, operatorKey };