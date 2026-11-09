import { SampleSonarItem } from '../types/sonar';

export const SAMPLE_SONAR_IMAGES: SampleSonarItem[] = [
  {
    id: 'pipe-debris',
    title: 'Disused Seafloor Pipeline & Industrial Scrap',
    description: 'High-frequency SSS waterfall recording showing a continuous rigid linear pipeline casting a sharp acoustic shadow across sandy sediment with scattered metal debris.',
    targetExpectation: 'Linear steel pipeline (Man-Made) & debris pieces',
    src: '/src/assets/images/sample_sonar_pipe_1794121483836.jpg',
  },
  {
    id: 'ghost-net',
    title: 'Discarded Ghost Fishing Net & Steel Cables',
    description: 'Acoustic survey showing tangled synthetic trawl netting, ground cables, and high-reflectivity acoustic floats snagged on the seabed floor.',
    targetExpectation: 'Entangled fishing gear (Man-Made Debris)',
    src: '/src/assets/images/sample_sonar_net_1794121483909.jpg',
  },
  {
    id: 'rocky-outcrop',
    title: 'Natural Granite Outcrop & Sand Ripples',
    description: 'Geological acoustic scan showing irregular bedrock outcrop, boulder field, and natural wave-formed sand ripples with non-geometric shadows.',
    targetExpectation: 'Natural geological formations & ripples (Natural)',
    src: '/src/assets/images/sample_sonar_rocks_1794121483988.jpg',
  },
  {
    id: 'wreck-field',
    title: 'Shipwreck Structural Debris Field',
    description: 'High-contrast acoustic echogram capturing transverse hull ribs, structural metal framing, anchor, and fragmented plates on a silty seabed.',
    targetExpectation: 'Maritime wreckage & structural elements (Man-Made)',
    src: '/src/assets/images/sample_sonar_wreck_1794121485142.jpg',
  },
];

/**
 * Loads an image from URL and converts to base64 Data URL and extracts natural dimensions
 */
export async function loadImageAsBase64(imageUrl: string): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
}> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to get 2D canvas context'));
        return;
      }
      ctx.drawImage(img, 0, 0);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      // Rough estimate of size from dataUrl
      const head = 'data:image/jpeg;base64,';
      const sizeBytes = Math.round(((dataUrl.length - head.length) * 3) / 4);
      resolve({
        dataUrl,
        width: canvas.width,
        height: canvas.height,
        sizeBytes,
      });
    };
    img.onerror = (e) => reject(new Error('Failed to load sample image: ' + e));
    img.src = imageUrl;
  });
}
