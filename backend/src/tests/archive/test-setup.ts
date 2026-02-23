import { BaseFingerprintService } from './services/fingerprinting/base-fingerprint.service';

class SetupTester extends BaseFingerprintService {
  async test() {
    console.log('🧪 Testing Phase 1 Setup...\n');

    // Test 1: Verify dependencies
    const deps = await this.verifyDependencies();

    if (!deps.allOk) {
      console.error('\n❌ Setup incomplete! Please install missing dependencies.\n');
      process.exit(1);
    }

    // Test 2: Test temp directory
    console.log('📝 Testing temp directory...');
    const testFile = this.generateTempFilename('txt');
    await require('fs-extra').writeFile(testFile, 'test');
    console.log('✅ Temp directory working');

    // Test 3: Cleanup
    await this.cleanupAll();

    console.log('\n🎉 Phase 1 Setup Complete!\n');
    console.log('Next: Run Day 2 - Audio Fingerprinting\n');
  }
}

const tester = new SetupTester();
tester.test().catch(console.error);