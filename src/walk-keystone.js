/* The moving messages of the Keystone request explorer. Authoritative copy: this file. tools/build.mjs inlines it into <script id="walk">.
   The steps come from the walk of the guide. This file adds the place of each component, the host frames, and for each step
   the phase and the messages with their real sender. The format is explained at Flow.fromWalk in src/flow.js:
   "title prefix :: from>to+label ; ..."  kinds: + API, ~ database, RPC or management, * data, % LAN 1, & LAN 2, = work inside the component. */
const WALK={
  cells:{cli:[0,0],ks1:[1,0],ks2:[2,0],nova:[3,0],neu:[4,0],idp:[0,1],k1:[1,1],k2:[2,1],np:[3,1],qp:[4,1],mc:[1,2],db:[2,2],ldap:[3,2],nc:[4,2]},
  frames:[['Controller roles',['ks1','ks2','k1','k2','mc','db','ldap']],['Services',['nova','neu','np','qp','nc']]],
  names:{cli:'alice · CLI'},
  moves:{
token:`# Request
alice requests a token :: =Password, project demo
HAProxy sends the request :: cli>ks1+Password, project demo
alice signs in :: =Sign in
The provider authenticates :: cli>idp+Sign in as alice
The provider rejects :: cli>idp+Sign in as alice
# Check
Apache validates :: idp>cli+Access token ; cli>ks1+Access token
No mapping rule :: idp>cli+Access token ; cli>ks1+Access token
keystone checks alice :: ks1>db~Hash of alice?
The password hash :: ks1>db~Hash of alice?
The user is locked :: ks1>db~Hash of alice?
MariaDB does not answer :: ks1>db~Hash of alice?
keystone binds to LDAP :: ks1>ldap~Bind as alice
The LDAP bind fails :: ks1>ldap~Bind as alice
The LDAP server :: ks1>ldap~Bind as alice
keystone records the shadow user :: ks1>db~Shadow user, groups
# Authorize
keystone computes the effective :: @>ks1~Password is correct ; ks1>db~Roles on demo?
alice has no role :: @>ks1~Password is correct ; ks1>db~Roles on demo?
# Issue
keystone encrypts the payload :: db>ks1~Role: member ; ks1>k1~Primary key
keystone issues an unscoped :: db>ks1~User and groups ; ks1>k1~Primary key
The client receives the unscoped :: ks1>cli+Unscoped token
keystone stores the validation :: ks1>mc~Token data
alice receives the token :: ks1>cli+Token + catalog
# Rescope
The client rescopes :: cli>ks2+Unscoped token, demo
keystone computes roles from :: ks2>db~Roles of the groups?
Group demo-users has no role :: ks2>db~Roles of the groups?
ctl2 decrypts the unscoped :: db>ks2~Role: member ; ks2>k2~Keys on ctl2
alice receives a project-scoped :: ks2>cli+Token + catalog`,
app:`# Request
ci-runner authenticates :: =Application credential
HAProxy sends the request :: cli>ks1+Application credential
# Check
keystone checks the secret :: ks1>db~Secret, expiry, owner?
The application credential expired :: ks1>db~Secret, expiry, owner?
keystone checks that alice :: db>ks1~Secret is correct ; ks1>db~Roles of alice?
alice lost the member role :: db>ks1~Secret is correct ; ks1>db~Roles of alice?
# Issue
keystone issues a token :: db>ks1~Roles still valid ; ks1>k1~Primary key
ci-runner receives :: ks1>cli+Token + catalog`,
call:`# Request
alice sends GET :: =List servers
admin sends GET :: =List servers
The auth_token middleware :: cli>nova+GET /servers, token
The catalog URL :: cli>nova+GET /servers, token
# Validate
Nova asks keystone :: nova>ks2+Is the token valid?
ctl2 decrypts :: ks2>k2~Keys on ctl2
The token expired :: ks2>k2~Keys on ctl2
No key on ctl2 :: ks2>k2~Keys on ctl2
ctl2 reads the token :: ks2>k2~Keys on ctl2
keystone checks revocation :: ks2>db~Revoked? Roles?
ctl2 returns the token data :: db>ks2~Not revoked, roles ; ks2>nova+Valid: user and roles
The middleware sets :: =Identity headers
# Authorize
oslo.policy evaluates :: nova>np~servers:index?
The rule refuses :: nova>np~servers:index?
# Answer
alice receives the server list :: np>nova~Allowed ; nova>cli+Server list`,
svc:`# Request
alice asks Nova :: =Create a server
nova-api validates :: cli>nova+POST /servers, token
# Call
Nova calls Neutron :: nova>nc~Build the server
Neutron receives :: nc>neu+User + service token
Neutron receives only :: nc>neu+User token only
# Validate
keystone validates :: neu>ks1+Are both tokens valid?
keystone validates only :: neu>ks1+Is the token valid?
ctl1 decrypts both :: ks1>k1~Keys on ctl1
ctl1 rejects :: ks1>k1~Keys on ctl1
The middleware confirms :: ks1>neu+Valid, role service
The service token has no :: ks1>neu+Valid, no service role
# Authorize
Neutron policy allows :: neu>qp~Bind the port?`,
revoke:`# Revoke
alice deletes her token :: =Revoke T1
keystone on ctl1 handles :: cli>ks1+DELETE T1
keystone records :: ks1>db~Revoke audit ID of T1
# Reuse
An old script reuses :: =Use T1 again
The middleware cache has no :: cli>nova+GET /servers, T1
The middleware cache still :: cli>nova+GET /servers, T1
# Validate
Nova asks ctl2 :: nova>ks2+Is T1 valid?
ctl2 finds the revocation :: ks2>db~Revocation events?
ctl2 returns 404 :: db>ks2~T1 is revoked ; ks2>nova+404 Not Found
# Reject
Nova rejects :: nova>cli+401 Unauthorized`}};
