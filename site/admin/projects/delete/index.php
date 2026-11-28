<?php

declare(strict_types=1);

require_once __DIR__ . '/../../../app/bootstrap.php';

require_admin();
require_post();
verify_csrf();
db_execute('DELETE FROM projects WHERE id = :id', ['id' => post_int('id')]);
redirect('/admin/projects/');
