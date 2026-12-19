import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  clearCustomIllustrationsState,
  createExerciseIllustrationRepository,
  ExerciseIllustrationPersistenceAdapter,
  ExerciseIllustrationRecord,
  MAX_EXERCISE_ILLUSTRATION_BYTES,
  resolveCanonicalExerciseIdForIllustration,
  resolveEffectiveExerciseImageReference,
  setCustomIllustrationsState,
  validateExerciseImageFile,
} from './exerciseIllustrationService';
import {
  BARBELL_EZ_BICEPS_CURL_IMAGE_URL,
  DUMBBELL_BICEPS_CURL_IMAGE_URL,
  getExerciseImageReference,
  HAMMER_CURL_IMAGE_URL,
} from '../data/exerciseVisualRegistry';
import { CAPABILITY_BY_ID } from '../data/capabilitiesRegistry';
import { getProgressiveOverloadCatalog } from './capabilitySyncService';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { SUBSTITUTION_EXERCISES } from './programEngine';
import { StorageService } from './storageService';
import { UserProfile } from '../types';

console.log('=== EXERCISE ILLUSTRATION UPLOAD MANAGER & SYNC TEST SUITE ===');

function makeHeaderBytes(kind: 'jpg' | 'png' | 'webp' | 'fake'): Uint8Array {
  if (kind === 'jpg') {
    return new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00]);
  }
  if (kind === 'png') {
    return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48]);
  }
  if (kind === 'webp') {
    return new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50]);
  }
  return new Uint8Array([0x3c, 0x73, 0x76, 0x67, 0x20, 0x78, 0x6d, 0x6c, 0x6e, 0x73, 0x3d, 0x22, 0x68, 0x74]);
}

function makeFakeFile(params: {
  name: string;
  type: string;
  size: number;
  kind: 'jpg' | 'png' | 'webp' | 'fake';
}) {
  const bytes = makeHeaderBytes(params.kind);
  return {
    name: params.name,
    type: params.type,
    size: params.size,
    async arrayBuffer() {
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    },
  };
}

async function runTests() {
  clearCustomIllustrationsState();

  // 1. Validate file extensions, MIME types, magic bytes, and size cap
  const validJpg = await validateExerciseImageFile(
    makeFakeFile({ name: 'kickback.jpg', type: 'image/jpeg', size: 120_000, kind: 'jpg' }),
    'id'
  );
  assert.equal(validJpg.valid, true, 'JPG file passes validation');
  assert.equal(validJpg.mimeType, 'image/jpeg');

  const validJpeg = await validateExerciseImageFile(
    makeFakeFile({ name: 'kickback.jpeg', type: 'image/jpeg', size: 150_000, kind: 'jpg' }),
    'id'
  );
  assert.equal(validJpeg.valid, true, 'JPEG file passes validation');

  const validPng = await validateExerciseImageFile(
    makeFakeFile({ name: 'crunch.png', type: 'image/png', size: 220_000, kind: 'png' }),
    'id'
  );
  assert.equal(validPng.valid, true, 'PNG file passes validation');

  const validWebp = await validateExerciseImageFile(
    makeFakeFile({ name: 'twist.webp', type: 'image/webp', size: 180_000, kind: 'webp' }),
    'id'
  );
  assert.equal(validWebp.valid, true, 'WEBP file passes validation');

  const invalidSvg = await validateExerciseImageFile(
    makeFakeFile({ name: 'vector.svg', type: 'image/svg+xml', size: 5_000, kind: 'fake' }),
    'id'
  );
  assert.equal(invalidSvg.valid, false, 'SVG file is rejected');

  const disguisedSvgAsPng = await validateExerciseImageFile(
    makeFakeFile({ name: 'spoof.png', type: 'image/png', size: 5_000, kind: 'fake' }),
    'id'
  );
  assert.equal(disguisedSvgAsPng.valid, false, 'Spoofed file without PNG magic bytes is rejected');

  const oversizedFile = await validateExerciseImageFile(
    makeFakeFile({
      name: 'huge.png',
      type: 'image/png',
      size: MAX_EXERCISE_ILLUSTRATION_BYTES + 1,
      kind: 'png',
    }),
    'id'
  );
  assert.equal(oversizedFile.valid, false, 'Files exceeding 5 MB are rejected');

  // 2. Upload, Replace, Delete lifecycle backed by simulated Firebase Storage + Firestore adapter
  const storageBucket = new Map<string, { size: number; mimeType: string }>();
  const firestoreSubcollection = new Map<string, ExerciseIllustrationRecord>();
  const deletedStoragePaths: string[] = [];

  const mockAdapter: ExerciseIllustrationPersistenceAdapter = {
    async ensureUserParentExists() {},
    async uploadFile({ storagePath, file, mimeType, onProgress }) {
      onProgress?.(35);
      storageBucket.set(storagePath, { size: file.size, mimeType });
      onProgress?.(100);
      return `https://firebasestorage.googleapis.com/v0/b/startset-test/o/${encodeURIComponent(
        storagePath
      )}?alt=media`;
    },
    async deleteStorageObject(storagePath) {
      deletedStoragePaths.push(storagePath);
      storageBucket.delete(storagePath);
    },
    async saveFirestoreRecord(userId, record) {
      // Guard: ensure no base64 data URI ever enters Firestore
      assert.ok(!record.imageUrl?.startsWith('data:'), 'Firestore must never store Base64 data URIs');
      firestoreSubcollection.set(`${userId}/${record.exerciseId}`, record);
    },
    async deleteFirestoreRecord(userId, exerciseId) {
      firestoreSubcollection.delete(`${userId}/${exerciseId}`);
    },
  };

  const repo = createExerciseIllustrationRepository(mockAdapter, { syncGlobalStore: true });
  const uidA = 'user_alpha_123';
  const uidB = 'user_beta_456';

  // Ensure dumbbell_triceps_kickback starts unillustrated (placeholder mode)
  assert.equal(
    resolveEffectiveExerciseImageReference({
      id: 'dumbbell_triceps_kickback',
      canonicalId: 'dumbbell_triceps_kickback',
      name: 'Dumbbell Triceps Kickback',
      equipment: 'Dumbbells',
    }),
    null,
    'Unillustrated exercise starts with null (placeholder)'
  );

  // Upload image for dumbbell_triceps_kickback
  setCustomIllustrationsState(uidA, {}, { persistLocalCache: false });
  const progressEvents: number[] = [];
  const kickbackRec1 = await repo.uploadIllustration({
    userId: uidA,
    exerciseId: 'dumbbell_triceps_kickback',
    exerciseName: 'Dumbbell Triceps Kickback',
    file: makeFakeFile({ name: 'kickback_v1.png', type: 'image/png', size: 123_456, kind: 'png' }),
    onProgress: (p) => progressEvents.push(p),
  });

  assert.ok(progressEvents.includes(100), 'Upload progress reaches 100%');
  assert.equal(kickbackRec1.status, 'active');
  assert.ok(kickbackRec1.storagePath && storageBucket.has(kickbackRec1.storagePath), 'File exists in Storage');
  assert.ok(
    firestoreSubcollection.has(`${uidA}/dumbbell_triceps_kickback`),
    'Metadata exists in Firestore subcollection'
  );

  const resolvedKickback1 = resolveEffectiveExerciseImageReference({
    id: 'dumbbell_triceps_kickback',
    canonicalId: 'dumbbell_triceps_kickback',
    name: 'Dumbbell Triceps Kickback',
    equipment: 'Dumbbells',
  });
  assert.equal(resolvedKickback1?.imageUrl, kickbackRec1.imageUrl, 'Uploaded image renders immediately');

  // Replace image for dumbbell_triceps_kickback -> old storage object cleaned up
  await new Promise((r) => setTimeout(r, 5));
  const kickbackRec2 = await repo.uploadIllustration({
    userId: uidA,
    exerciseId: 'dumbbell_triceps_kickback',
    exerciseName: 'Dumbbell Triceps Kickback',
    file: makeFakeFile({ name: 'kickback_v2.webp', type: 'image/webp', size: 98_765, kind: 'webp' }),
    previousRecord: kickbackRec1,
  });
  assert.notEqual(kickbackRec2.imageUrl, kickbackRec1.imageUrl, 'Replacement generates new Storage URL');
  assert.ok(
    deletedStoragePaths.includes(kickbackRec1.storagePath!),
    'Replacing image deletes old Storage object'
  );
  assert.ok(!storageBucket.has(kickbackRec1.storagePath!), 'Old Storage object removed from bucket');
  assert.ok(storageBucket.has(kickbackRec2.storagePath!), 'New Storage object stored in bucket');

  // Delete uploaded image -> removes Storage & Firestore doc -> returns to null placeholder
  await repo.deleteIllustration({
    userId: uidA,
    exerciseId: 'dumbbell_triceps_kickback',
    exerciseName: 'Dumbbell Triceps Kickback',
    currentRecord: kickbackRec2,
    hasStaticBuiltIn: false,
  });
  assert.ok(!storageBucket.has(kickbackRec2.storagePath!), 'Deleted Storage object removed');
  assert.ok(!firestoreSubcollection.has(`${uidA}/dumbbell_triceps_kickback`), 'Firestore doc deleted');
  assert.equal(
    resolveEffectiveExerciseImageReference({
      id: 'dumbbell_triceps_kickback',
      canonicalId: 'dumbbell_triceps_kickback',
      name: 'Dumbbell Triceps Kickback',
      equipment: 'Dumbbells',
    }),
    null,
    'Deleted custom illustration returns to null placeholder'
  );

  // 3. Exact Canonical ID Isolation across Profil & Kemampuan, Menu Latihan, and Progressive Overload
  const customCurlRec = await repo.uploadIllustration({
    userId: uidA,
    exerciseId: 'dumbbell_biceps_curl',
    exerciseName: 'Dumbbell Biceps Curl',
    file: makeFakeFile({ name: 'my_db_curl.jpg', type: 'image/jpeg', size: 88_000, kind: 'jpg' }),
  });

  // Profil & Kemampuan
  const capDef = CAPABILITY_BY_ID['dumbbell_biceps_curl'];
  assert.equal(
    resolveEffectiveExerciseImageReference({
      id: capDef.id,
      canonicalId: capDef.id,
      name: capDef.name,
      equipment: capDef.equipmentLabel,
    })?.imageUrl,
    customCurlRec.imageUrl,
    'Custom Dumbbell Biceps Curl illustration appears in Profil & Kemampuan'
  );

  // Menu Latihan (substitution ID and program exercise object)
  const subDbCurl = Object.values(SUBSTITUTION_EXERCISES)
    .flat()
    .find((ex) => ex.id === 'sub-db-bicep-curl')!;
  assert.equal(
    resolveCanonicalExerciseIdForIllustration(subDbCurl),
    'dumbbell_biceps_curl',
    'Menu Latihan sub-db-bicep-curl maps strictly to dumbbell_biceps_curl'
  );
  assert.equal(
    resolveEffectiveExerciseImageReference(subDbCurl)?.imageUrl,
    customCurlRec.imageUrl,
    'Custom Dumbbell Biceps Curl illustration appears automatically in Menu Latihan'
  );

  // Progressive Overload catalog
  const mockUser: UserProfile = {
    id: uidA,
    name: 'Tester',
    email: 'tester@startset.app',
    createdAt: '2026-04-01T00:00:00.000Z',
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-04-12',
    streakDays: 0,
    lastActiveDate: '2026-04-12',
    assessment: {
      goal: 'muscle_building',
      level: 'intermediate',
      equipment: 'full_gym',
      hasDumbbells: true,
      hasBarbell: true,
      hasBench: true,
      hasPullUpBarAccess: true,
      daysPerWeek: 4,
      preferredDuration: '45_60_min',
      physicalLimitation: 'none',
    },
  };
  const ppl = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
  const poCatalog = getProgressiveOverloadCatalog(mockUser, ppl);
  const poDbCurl = poCatalog.find((i) => i.id === 'dumbbell_biceps_curl')!;
  assert.equal(
    resolveEffectiveExerciseImageReference({
      id: poDbCurl.id,
      canonicalId: poDbCurl.definition?.id,
      name: poDbCurl.name,
      equipment: poDbCurl.equipment,
    })?.imageUrl,
    customCurlRec.imageUrl,
    'Custom Dumbbell Biceps Curl illustration appears automatically in Progressive Overload'
  );

  // Sibling exercises MUST NEVER receive Dumbbell Biceps Curl's custom image
  assert.equal(
    resolveEffectiveExerciseImageReference({
      id: 'barbell_ez_biceps_curl',
      canonicalId: 'barbell_ez_biceps_curl',
      name: 'Barbell / EZ-Bar Biceps Curl',
      equipment: 'Barbell / EZ-Bar',
    })?.imageUrl,
    BARBELL_EZ_BICEPS_CURL_IMAGE_URL,
    'Barbell/EZ-Bar Biceps Curl retains its own illustration and does NOT receive DB Curl custom upload'
  );
  assert.equal(
    resolveEffectiveExerciseImageReference({
      id: 'hammer_curl',
      canonicalId: 'hammer_curl',
      name: 'Hammer Curl',
      equipment: 'Dumbbells',
    })?.imageUrl,
    HAMMER_CURL_IMAGE_URL,
    'Hammer Curl retains its own illustration and does NOT receive DB Curl custom upload'
  );

  // 4. Deleting a built-in-supported exercise hides ONLY that exercise for the user without touching static registry
  const hiddenCurl = await repo.deleteIllustration({
    userId: uidA,
    exerciseId: 'dumbbell_biceps_curl',
    exerciseName: 'Dumbbell Biceps Curl',
    currentRecord: customCurlRec,
    hasStaticBuiltIn: true,
  });
  assert.equal(hiddenCurl?.status, 'hidden');
  assert.equal(
    resolveEffectiveExerciseImageReference({
      id: 'dumbbell_biceps_curl',
      canonicalId: 'dumbbell_biceps_curl',
      name: 'Dumbbell Biceps Curl',
      equipment: 'Dumbbells',
    }),
    null,
    'Deleted illustration shows null placeholder cleanly'
  );
  assert.equal(
    getExerciseImageReference({
      id: 'dumbbell_biceps_curl',
      canonicalId: 'dumbbell_biceps_curl',
      name: 'Dumbbell Biceps Curl',
      equipment: 'Dumbbells',
    })?.imageUrl,
    DUMBBELL_BICEPS_CURL_IMAGE_URL,
    'Static built-in exerciseVisualRegistry remains completely untouched'
  );

  // 5. Logout, Account Switch Isolation, and Re-login / Cross-Device Hydration
  const uploadedAgain = await repo.uploadIllustration({
    userId: uidA,
    exerciseId: 'standing_side_leg_lift',
    exerciseName: 'Standing Side Leg Lift',
    file: makeFakeFile({ name: 'side-leg-lift.png', type: 'image/png', size: 75_000, kind: 'png' }),
    previousRecord: null,
  });

  // Logout clears store
  clearCustomIllustrationsState();
  assert.equal(
    resolveEffectiveExerciseImageReference({
      id: 'standing_side_leg_lift',
      canonicalId: 'standing_side_leg_lift',
      name: 'Standing Side Leg Lift',
    }),
    null,
    'After logout, Account A custom illustrations are cleared from active memory'
  );

  // Account B login has empty map -> cannot see Account A's image
  setCustomIllustrationsState(uidB, {}, { persistLocalCache: false });
  assert.equal(
    resolveEffectiveExerciseImageReference({
      id: 'standing_side_leg_lift',
      canonicalId: 'standing_side_leg_lift',
      name: 'Standing Side Leg Lift',
    }),
    null,
    'Account B does NOT see Account A custom illustrations'
  );

  // Account A logs back in on another device -> Firestore hydration restores uploaded image
  const remoteA = firestoreSubcollection.get(`${uidA}/standing_side_leg_lift`)!;
  setCustomIllustrationsState(uidA, { standing_side_leg_lift: remoteA }, { persistLocalCache: false });
  assert.equal(
    resolveEffectiveExerciseImageReference({
      id: 'standing_side_leg_lift',
      canonicalId: 'standing_side_leg_lift',
      name: 'Standing Side Leg Lift',
    })?.imageUrl,
    uploadedAgain.imageUrl,
    'Re-login / cross-device Firestore hydration restores Account A uploaded illustration'
  );

  // 6. Editing or deleting capability data never removes custom illustrations
  const memoryStorage = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => memoryStorage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memoryStorage.set(k, String(v));
    },
    removeItem: (k: string) => {
      memoryStorage.delete(k);
    },
    clear: () => {
      memoryStorage.clear();
    },
  };
  StorageService.saveCurrentUser(mockUser, { skipSyncListener: true });
  StorageService.updateBodyweightCapability({
    id: 'standing_side_leg_lift',
    name: 'Standing Side Leg Lift',
    reps: 20,
    movementVariation: 'Standard',
    difficultyRating: 3,
  });
  StorageService.deleteCapabilityRecord('bodyweight', 'standing_side_leg_lift');
  assert.equal(
    resolveEffectiveExerciseImageReference({
      id: 'standing_side_leg_lift',
      canonicalId: 'standing_side_leg_lift',
      name: 'Standing Side Leg Lift',
    })?.imageUrl,
    uploadedAgain.imageUrl,
    'Saving or deleting capability data NEVER overwrites or deletes exercise illustrations'
  );

  // 7. Static & Security Wiring Checks
  const rootDir = process.cwd();
  const blueprint = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'firebase-blueprint.json'), 'utf-8')
  );
  assert.ok(blueprint.entities?.ExerciseIllustrationAsset, 'firebase-blueprint.json defines ExerciseIllustrationAsset');
  assert.ok(
    blueprint.firestore?.['/users/{userId}/exerciseIllustrations/{exerciseId}'],
    'firebase-blueprint.json maps /users/{userId}/exerciseIllustrations/{exerciseId}'
  );

  const rulesSource = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf-8');
  assert.ok(
    rulesSource.includes('match /exerciseIllustrations/{exerciseId}') &&
      rulesSource.includes('isValidExerciseIllustrationAsset') &&
      rulesSource.includes('isOwner(userId)'),
    'firestore.rules enforces hardened owner + schema validation on exerciseIllustrations subcollection'
  );

  const illustrationUiSource = fs.readFileSync(
    path.join(rootDir, 'src/components/ExerciseIllustration.tsx'),
    'utf-8'
  );
  assert.ok(
    illustrationUiSource.includes('object-contain') &&
      !illustrationUiSource.includes('object-cover') &&
      illustrationUiSource.includes('getExerciseImageFromRegistry') &&
      !illustrationUiSource.includes('exerciseIllustrationService'),
    'ExerciseVisualMedia uses object-contain (uncropped) and resolves illustrations from centralized exerciseImageRegistry'
  );

  const profileViewSource = fs.readFileSync(
    path.join(rootDir, 'src/components/ProfileCapabilitiesView.tsx'),
    'utf-8'
  );
  assert.ok(
    profileViewSource.includes('<ExerciseVisualMedia') &&
      !profileViewSource.includes('Tambahkan Gambar') &&
      !profileViewSource.includes('Ganti Gambar') &&
      !profileViewSource.includes('Hapus Gambar') &&
      !profileViewSource.includes('IllustrationPreviewModal') &&
      !profileViewSource.includes('IllustrationDeleteConfirmModal'),
    'ProfileCapabilitiesView renders centralized ExerciseVisualMedia without legacy upload controls'
  );

  const appSource = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf-8');
  assert.ok(
    appSource.includes('subscribeToUserExerciseIllustrations') &&
      appSource.includes('clearCustomIllustrationsState'),
    'App.tsx wires real-time custom illustration subscription and logout cleanup'
  );

  // 8. Performance, File Size Formatting, Real Progress, Error Mapping & Retry Recovery Checks
  const {
    computeScaledDimensions,
    formatIllustrationFileSize,
    mapStorageUploadError,
  } = await import('./exerciseIllustrationService');

  assert.equal(formatIllustrationFileSize(500), '500 B');
  assert.equal(formatIllustrationFileSize(45 * 1024), '45.0 KB');
  assert.equal(formatIllustrationFileSize(256 * 1024), '256 KB');
  assert.equal(formatIllustrationFileSize(1024 * 1024), '1.00 MB');
  assert.equal(formatIllustrationFileSize(2.5 * 1024 * 1024), '2.50 MB', '2.5 MB must never render as 0.00 MB');

  const scaledLandscape = computeScaledDimensions(2560, 1440, 1280);
  assert.equal(scaledLandscape.wasResized, true);
  assert.equal(scaledLandscape.width, 1280);
  assert.equal(scaledLandscape.height, 720, 'Aspect ratio 16:9 preserved exactly');

  const scaledPortrait = computeScaledDimensions(1600, 3200, 1280);
  assert.equal(scaledPortrait.wasResized, true);
  assert.equal(scaledPortrait.width, 640);
  assert.equal(scaledPortrait.height, 1280, 'Aspect ratio 1:2 preserved exactly');

  const unscaledSmall = computeScaledDimensions(800, 600, 1280);
  assert.equal(unscaledSmall.wasResized, false);
  assert.equal(unscaledSmall.width, 800);
  assert.equal(unscaledSmall.height, 600);

  // Real progress starts at 0 (no fake 5%), progresses genuinely, and emits clear stages
  const realProgressTrace: number[] = [];
  const stageTrace: string[] = [];
  const chunkedAdapter: ExerciseIllustrationPersistenceAdapter = {
    async ensureUserParentExists() {},
    async uploadFile({ storagePath, file, mimeType, onProgress }) {
      onProgress?.(0);
      onProgress?.(24);
      onProgress?.(61);
      onProgress?.(88);
      storageBucket.set(storagePath, { size: file.size, mimeType });
      onProgress?.(100);
      return `https://firebasestorage.googleapis.com/v0/b/startset-test/o/${encodeURIComponent(
        storagePath
      )}?alt=media`;
    },
    async deleteStorageObject(storagePath) {
      storageBucket.delete(storagePath);
    },
    async saveFirestoreRecord(userId, record) {
      firestoreSubcollection.set(`${userId}/${record.exerciseId}`, record);
    },
    async deleteFirestoreRecord(userId, exerciseId) {
      firestoreSubcollection.delete(`${userId}/${exerciseId}`);
    },
  };
  const chunkedRepo = createExerciseIllustrationRepository(chunkedAdapter, { syncGlobalStore: false });
  await chunkedRepo.uploadIllustration({
    userId: uidA,
    exerciseId: 'plank',
    exerciseName: 'Plank',
    file: makeFakeFile({ name: 'plank.webp', type: 'image/webp', size: 420_000, kind: 'webp' }),
    onProgress: (p) => realProgressTrace.push(p),
    onStageChange: (s) => stageTrace.push(s),
  });
  assert.deepEqual(realProgressTrace, [0, 0, 24, 61, 88, 100], 'Progress is genuine and never starts with fake 5%');
  assert.deepEqual(stageTrace, ['optimizing', 'uploading', 'saving_metadata', 'idle']);

  // Transient upload failure followed by clean retry ("Coba Lagi")
  let failOnce = true;
  const flakyAdapter: ExerciseIllustrationPersistenceAdapter = {
    async ensureUserParentExists() {},
    async uploadFile({ storagePath, file, mimeType, onProgress }) {
      onProgress?.(0);
      if (failOnce) {
        failOnce = false;
        const err: any = new Error('Simulated timeout');
        err.code = 'storage/retry-limit-exceeded';
        throw err;
      }
      onProgress?.(50);
      storageBucket.set(storagePath, { size: file.size, mimeType });
      onProgress?.(100);
      return `https://firebasestorage.googleapis.com/v0/b/startset-test/o/${encodeURIComponent(
        storagePath
      )}?alt=media`;
    },
    async deleteStorageObject(storagePath) {
      storageBucket.delete(storagePath);
    },
    async saveFirestoreRecord(userId, record) {
      firestoreSubcollection.set(`${userId}/${record.exerciseId}`, record);
    },
    async deleteFirestoreRecord(userId, exerciseId) {
      firestoreSubcollection.delete(`${userId}/${exerciseId}`);
    },
  };
  const flakyRepo = createExerciseIllustrationRepository(flakyAdapter, { syncGlobalStore: false });
  await assert.rejects(
    () =>
      flakyRepo.uploadIllustration({
        userId: uidA,
        exerciseId: 'push_ups',
        exerciseName: 'Push-Ups',
        file: makeFakeFile({ name: 'pushup.jpg', type: 'image/jpeg', size: 310_000, kind: 'jpg' }),
      }),
    /timeout|Simulated/i
  );
  assert.equal(firestoreSubcollection.has(`${uidA}/push_ups`), false, 'Failed upload never saves partial Firestore record');

  const retriedRecord = await flakyRepo.uploadIllustration({
    userId: uidA,
    exerciseId: 'push_ups',
    exerciseName: 'Push-Ups',
    file: makeFakeFile({ name: 'pushup.jpg', type: 'image/jpeg', size: 310_000, kind: 'jpg' }),
  });
  assert.equal(retriedRecord.status, 'active', 'Retry after failed upload succeeds cleanly');

  // Error mapper produces clear actionable diagnostics for Storage failures
  assert.match(
    mapStorageUploadError({ code: 'storage/bucket-not-found' }, 'id', 'demo.firebasestorage.app').message,
    /Bucket Firebase Storage/i
  );
  assert.match(
    mapStorageUploadError({ code: 'storage/unauthorized' }, 'id').message,
    /Storage Rules/i
  );
  assert.match(
    mapStorageUploadError({ code: 'storage/timeout' }, 'id').message,
    /Coba Lagi/i
  );

  // Source guards verifying fake progress removed & retry UI wired
  const modalSource = fs.readFileSync(
    path.join(rootDir, 'src/components/ExerciseIllustrationManagerModal.tsx'),
    'utf-8'
  );
  assert.ok(
    modalSource.includes('formatIllustrationFileSize') &&
      modalSource.includes('Coba Lagi') &&
      !modalSource.includes('Math.max(5,'),
    'Modal fixes file size calculation, removes fake 5% bar width, and includes Coba Lagi retry action'
  );
  assert.ok(
    !profileViewSource.includes('setUploadProgress(5)'),
    'ProfileCapabilitiesView no longer sets fake 5% initial progress'
  );
  const firebaseSource = fs.readFileSync(path.join(rootDir, 'src/services/firebase.ts'), 'utf-8');
  assert.ok(
    firebaseSource.includes('maxUploadRetryTime = 15000') &&
      firebaseSource.includes('maxOperationRetryTime = 10000'),
    'Firebase Storage instance sets bounded retry timeouts'
  );

  console.log('✅ All Exercise Illustration Upload Manager & Sync checks passed.');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
