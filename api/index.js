const { dispatchApi } = require("../lib/apiRouter");

module.exports = async function handler(req, res) {
  return dispatchApi(req, res);
};
