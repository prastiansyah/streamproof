import sharp from 'sharp';
import imghash from 'imghash';
import path from 'path';
import fs from 'fs-extra';

export interface RegionFingerprint {
  region: 'full' | 'top' | 'center' | 'gameplay';
  hash: string;
  weight: number;
}

export class MultiRegionMatcher {
  private tempDir: string;

  constructor() {
    this.tempDir = path.join(__dirname, '../../../temp/regions');
    fs.ensureDirSync(this.tempDir);
  }

  /**
   * Generate fingerprints for multiple regions of a frame
   * Handles split-screen, overlays, etc.
   */
  async generateRegionalFingerprints(
    imagePath: string
  ): Promise<RegionFingerprint[]> {
    const fingerprints: RegionFingerprint[] = [];

    try {
      const image = sharp(imagePath);
      const metadata = await image.metadata();
      const width = metadata.width || 1920;
      const height = metadata.height || 1080;

      // Define regions
      const regions = {
        full: { left: 0, top: 0, width, height, weight: 1.0 },
        top: { left: 0, top: 0, width, height: Math.floor(height * 0.7), weight: 2.0 }, // Top 70% (gameplay area)
        center: { left: Math.floor(width * 0.25), top: Math.floor(height * 0.25), width: Math.floor(width * 0.5), height: Math.floor(height * 0.5), weight: 1.5 },
      };

      // Generate hash for each region
      for (const [regionName, region] of Object.entries(regions)) {
        const croppedPath = path.join(this.tempDir, `${Date.now()}-${regionName}.jpg`);

        await sharp(imagePath)
          .extract({ 
            left: region.left, 
            top: region.top, 
            width: region.width, 
            height: region.height 
          })
          .resize(320, 240)
          .toFile(croppedPath);

        const hash = await imghash.hash(croppedPath, 16);

        fingerprints.push({
          region: regionName as any,
          hash,
          weight: region.weight,
        });

        await fs.remove(croppedPath);
      }

      return fingerprints;

    } catch (error: any) {
      console.error('Error generating regional fingerprints:', error.message);
      return [];
    }
  }

  /**
   * Compare regional fingerprints with weighted scoring
   */
  compareRegionalFingerprints(
    fp1: RegionFingerprint[],
    fp2: RegionFingerprint[]
  ): number {
    let totalSimilarity = 0;
    let totalWeight = 0;

    for (const region1 of fp1) {
      const region2 = fp2.find(r => r.region === region1.region);
      
      if (region2) {
        const similarity = this.compareHashes(region1.hash, region2.hash);
        totalSimilarity += similarity * region1.weight;
        totalWeight += region1.weight;
      }
    }

    return totalWeight > 0 ? totalSimilarity / totalWeight : 0;
  }

  /**
   * Compare two perceptual hashes
   */
  private compareHashes(hash1: string, hash2: string): number {
    if (hash1 === hash2) return 100;

    let distance = 0;
    const length = Math.min(hash1.length, hash2.length);

    for (let i = 0; i < length; i++) {
      if (hash1[i] !== hash2[i]) distance++;
    }

    return ((length - distance) / length) * 100;
  }

  async cleanup(): Promise<void> {
    await fs.emptyDir(this.tempDir);
  }
}