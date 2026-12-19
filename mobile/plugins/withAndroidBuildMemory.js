const {
  withGradleProperties,
  withProjectBuildGradle,
} = require('expo/config-plugins');

const MARKER = '// @nemo-android-memory-limits';

const GRADLE_PROPS = [
  {
    key: 'org.gradle.jvmargs',
    value:
      '-Xmx1792m -XX:MaxMetaspaceSize=512m -XX:+HeapDumpOnOutOfMemoryError -Dfile.encoding=UTF-8',
  },
  {
    key: 'kotlin.daemon.jvmargs',
    value: '-Xmx768m -XX:MaxMetaspaceSize=256m',
  },
  {
    key: 'org.gradle.parallel',
    value: 'false',
  },
  {
    key: 'org.gradle.workers.max',
    value: '1',
  },
];

const CMAKE_NINJA_LIMIT_BLOCK = `
${MARKER}
subprojects { subproject ->
  ["com.android.library", "com.android.application"].each { pluginId ->
    subproject.plugins.withId(pluginId) {
      def androidExt = subproject.extensions.findByName("android")
      if (androidExt != null) {
        androidExt.defaultConfig.externalNativeBuild.cmake.arguments(
          "-DCMAKE_JOB_POOLS=limit=2",
          "-DCMAKE_JOB_POOL_COMPILE=limit",
          "-DCMAKE_JOB_POOL_LINK=limit"
        )
      }
    }
  }
}
`;

function setGradleProperty(properties, key, value) {
  const index = properties.findIndex(
    (item) => item.type === 'property' && item.key === key
  );
  const entry = { type: 'property', key, value };
  if (index >= 0) {
    properties[index] = entry;
  } else {
    properties.push(entry);
  }
}

/**
 * Limits Gradle/Kotlin daemon heap and CMake/Ninja parallel jobs on EAS Android workers
 * so heavy C++ dependencies (Skia, Reanimated) do not exhaust container RAM.
 */
module.exports = function withAndroidBuildMemory(config) {
  config = withGradleProperties(config, (mod) => {
    for (const { key, value } of GRADLE_PROPS) {
      setGradleProperty(mod.modResults, key, value);
    }
    return mod;
  });

  config = withProjectBuildGradle(config, (mod) => {
    if (
      mod.modResults.language === 'groovy' &&
      !mod.modResults.contents.includes(MARKER)
    ) {
      mod.modResults.contents = `${mod.modResults.contents.trimEnd()}\n${CMAKE_NINJA_LIMIT_BLOCK}`;
    }
    return mod;
  });

  return config;
};
