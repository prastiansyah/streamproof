import {
  Client,
  PrivateKey,
  TopicCreateTransaction,
  TopicMessageSubmitTransaction,
  TopicId,
  AccountId,
} from '@hashgraph/sdk';

export class HederaService {
  private client: Client;

  constructor() {
    const operatorId = AccountId.fromString(process.env.HEDERA_ACCOUNT_ID!);
    const operatorKey = PrivateKey.fromStringED25519(process.env.HEDERA_PRIVATE_KEY!);

    // Create Hedera client for testnet
    this.client = Client.forTestnet();
    this.client.setOperator(operatorId, operatorKey);

    console.log('✅ Hedera client initialized');
    console.log('   Account ID:', operatorId.toString());
    console.log('   Network: Testnet');
  }

  /**
   * Create a new HCS topic for stream fingerprints
   */
  async createTopic(streamId: string, streamTitle: string): Promise<string> {
    try {
      console.log('📝 Creating Hedera topic for stream:', streamTitle);

      const transaction = new TopicCreateTransaction()
        .setTopicMemo(`StreamProof - ${streamTitle.substring(0, 50)}`)
        .setAdminKey(this.client.operatorPublicKey!)
        .setSubmitKey(this.client.operatorPublicKey!);

      const txResponse = await transaction.execute(this.client);
      const receipt = await txResponse.getReceipt(this.client);
      const topicId = receipt.topicId!;

      console.log('✅ Topic created successfully');
      console.log('   Topic ID:', topicId.toString());
      console.log('   Stream ID:', streamId);
      console.log('   Explorer:', `https://hashscan.io/testnet/topic/${topicId}`);

      return topicId.toString();
    } catch (error: any) {
      console.error('❌ Error creating topic:', error.message);
      throw error;
    }
  }

  /**
   * Submit fingerprint to HCS topic
   */
  async submitFingerprint(
    topicId: string,
    fingerprint: {
      streamId: string;
      timestampOffset: number;
      audioHash: string;
      visualHash: string;
    }
  ): Promise<string> {
    try {
      // Create fingerprint message
      const message = JSON.stringify({
        type: 'fingerprint',
        version: '1.0',
        timestamp: new Date().toISOString(),
        data: fingerprint,
      });

      console.log('📤 Submitting fingerprint to Hedera...');
      console.log('   Topic ID:', topicId);
      console.log('   Offset:', fingerprint.timestampOffset, 'seconds');

      const transaction = new TopicMessageSubmitTransaction()
        .setTopicId(TopicId.fromString(topicId))
        .setMessage(message);

      const txResponse = await transaction.execute(this.client);
      const receipt = await txResponse.getReceipt(this.client);

      console.log('✅ Fingerprint submitted successfully');
      console.log('   Sequence number:', receipt.topicSequenceNumber?.toString());

      return receipt.topicSequenceNumber?.toString() || '0';
    } catch (error: any) {
      console.error('❌ Error submitting fingerprint:', error.message);
      throw error;
    }
  }

  /**
   * Submit batch of fingerprints (for efficiency)
   */
  async submitBatchFingerprints(
    topicId: string,
    fingerprints: Array<{
      streamId: string;
      timestampOffset: number;
      audioHash: string;
      visualHash: string;
    }>
  ): Promise<number> {
    console.log(`📤 Submitting ${fingerprints.length} fingerprints to Hedera...`);

    let successCount = 0;

    for (const fingerprint of fingerprints) {
      try {
        await this.submitFingerprint(topicId, fingerprint);
        successCount++;

        // Small delay to avoid rate limits
        await new Promise(resolve => setTimeout(resolve, 100));
      } catch (error) {
        console.error('Failed to submit fingerprint:', fingerprint.timestampOffset);
      }
    }

    console.log(`✅ Submitted ${successCount}/${fingerprints.length} fingerprints`);

    return successCount;
  }

  /**
   * Get topic info
   */
  getTopicExplorerUrl(topicId: string): string {
    return `https://hashscan.io/testnet/topic/${topicId}`;
  }

  /**
   * Close Hedera client
   */
  async close() {
    this.client.close();
    console.log('✅ Hedera client closed');
  }
}