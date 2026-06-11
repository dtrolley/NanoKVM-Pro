package config

import (
	"os"

	"gopkg.in/yaml.v3"
)

// SetProto updates the web protocol ("http" or "https") and persists the full
// configuration back to disk. The change takes effect after the service is
// restarted.
func SetProto(proto string) error {
	instance.Proto = proto

	data, err := yaml.Marshal(&instance)
	if err != nil {
		return err
	}

	return os.WriteFile(ConfigurationFile, data, 0o644)
}
