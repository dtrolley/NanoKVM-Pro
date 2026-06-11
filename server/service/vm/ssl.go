package vm

import (
	"time"

	"NanoKVM-Server/config"
	"NanoKVM-Server/proto"
	"NanoKVM-Server/utils"

	"github.com/gin-gonic/gin"
	log "github.com/sirupsen/logrus"
)

const NanoKVMService = "nanokvm.service"

// GetSSLState reports whether the web interface is served over HTTPS.
func (s *Service) GetSSLState(c *gin.Context) {
	var rsp proto.Response

	conf := config.GetInstance()

	rsp.OkRspWithData(c, &proto.GetSSLStateRsp{
		Enabled: conf.Proto != "http",
	})
}

// SetSSL switches the web interface between HTTPS (enabled) and plain HTTP
// (disabled). The protocol change is persisted and applied by restarting the
// service. Disabling SSL avoids self-signed certificate warnings at the cost of
// transport encryption, so it should only be used on a trusted network.
func (s *Service) SetSSL(c *gin.Context) {
	var req proto.SetSSLReq
	var rsp proto.Response

	if err := proto.ParseFormRequest(c, &req); err != nil {
		rsp.ErrRsp(c, -1, "invalid arguments")
		return
	}

	protocol := "https"
	if !req.Enabled {
		protocol = "http"
	}

	if err := config.SetProto(protocol); err != nil {
		log.Errorf("failed to update web protocol: %s", err)
		rsp.ErrRsp(c, -2, "failed to update configuration")
		return
	}

	rsp.OkRsp(c)
	log.Debugf("set web protocol to %s", protocol)

	// Restart asynchronously so the HTTP response can flush before the current
	// listener is torn down.
	go func() {
		time.Sleep(500 * time.Millisecond)
		if err := utils.RestartService(NanoKVMService); err != nil {
			log.Errorf("failed to restart service after protocol change: %s", err)
		}
	}()
}
