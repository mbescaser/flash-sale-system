function uniqueUser(context, _events, next) {
  context.vars.userIdentifier = `user-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return next();
}

module.exports = {
  uniqueUser,
};
