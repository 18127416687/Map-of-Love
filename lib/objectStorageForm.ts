import {
  normalizeObjectStorageConfig,
  type ObjectStorageConfig,
  type ObjectStorageProvider,
} from "./objectStorage.ts";

export interface ObjectStorageFormValues {
  provider: ObjectStorageProvider;
  region: string;
  accessKeyId: string;
  accessKeySecret: string;
  bucket: string;
  publicDomain: string;
  uploadDomain: string;
  hasStoredCredentials?: boolean;
  storedCredentialsProvider?: ObjectStorageProvider;
}

export function createObjectStorageFormState(config?: ObjectStorageConfig | null): ObjectStorageFormValues {
  if (!config) {
    return {
      provider: "qiniu",
      region: "",
      accessKeyId: "",
      accessKeySecret: "",
      bucket: "",
      publicDomain: "",
      uploadDomain: "",
      hasStoredCredentials: false,
    };
  }

  return {
    provider: config.provider,
    region: config.region,
    accessKeyId: "",
    accessKeySecret: "",
    bucket: config.bucket,
    publicDomain: config.provider === "qiniu" ? config.publicDomain : "",
    uploadDomain: config.provider === "qiniu" ? config.uploadDomain ?? "" : "",
    hasStoredCredentials: true,
    storedCredentialsProvider: config.provider,
  };
}

export function getObjectStorageConfigForSave(
  values: ObjectStorageFormValues,
  storedConfig?: ObjectStorageConfig | null,
): ObjectStorageConfig | null {
  const canUseStoredCredentials = Boolean(storedConfig && storedConfig.provider === values.provider);

  return normalizeObjectStorageConfig({
    provider: values.provider,
    region: values.region,
    accessKeyId: values.accessKeyId || (canUseStoredCredentials ? storedConfig?.accessKeyId : ""),
    accessKeySecret: values.accessKeySecret || (canUseStoredCredentials ? storedConfig?.accessKeySecret : ""),
    bucket: values.bucket,
    publicDomain: values.publicDomain,
    uploadDomain: values.uploadDomain,
  });
}

export function hasObjectStorageFormConfig(
  values: ObjectStorageFormValues,
  storedConfig?: ObjectStorageConfig | null,
): boolean {
  if (getObjectStorageConfigForSave(values, storedConfig)) return true;

  if (!values.hasStoredCredentials || values.storedCredentialsProvider !== values.provider) {
    return false;
  }

  return Boolean(
    normalizeObjectStorageConfig({
      provider: values.provider,
      region: values.region,
      accessKeyId: "stored",
      accessKeySecret: "stored",
      bucket: values.bucket,
      publicDomain: values.publicDomain,
      uploadDomain: values.uploadDomain,
    }),
  );
}
