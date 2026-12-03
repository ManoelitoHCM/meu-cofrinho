package com.meucofrinho.category;

import java.net.URI;
import java.util.List;
import java.util.UUID;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import com.meucofrinho.shared.CurrentUserId;
import com.meucofrinho.shared.PageResponse;

import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/categories")
class CategoryController {

    private final CategoryService categoryService;

    CategoryController(CategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<CategoryResponse> create(@CurrentUserId UUID userId, @Valid @RequestBody CategoryRequest request) {
        Category category = categoryService.create(userId, request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(category.getId())
                .toUri();
        return ResponseEntity.created(location).body(CategoryResponse.from(category));
    }

    @GetMapping
    PageResponse<CategoryResponse> list(@CurrentUserId UUID userId, @ParameterObject @PageableDefault(sort = "name") Pageable pageable) {
        return PageResponse.from(categoryService.list(userId, pageable).map(CategoryResponse::from));
    }

    /** Público: a tela de cadastro mostra as sugestões antes de existir conta. */
    @GetMapping("/defaults")
    @SecurityRequirements
    List<DefaultCategoryResponse> defaults() {
        return categoryService.defaults().stream().map(DefaultCategoryResponse::from).toList();
    }

    @GetMapping("/{id}")
    CategoryResponse get(@CurrentUserId UUID userId, @PathVariable UUID id) {
        return CategoryResponse.from(categoryService.getById(userId, id));
    }

    @PutMapping("/{id}")
    CategoryResponse update(@CurrentUserId UUID userId, @PathVariable UUID id,
            @Valid @RequestBody CategoryRequest request) {
        return CategoryResponse.from(categoryService.update(userId, id, request));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@CurrentUserId UUID userId, @PathVariable UUID id) {
        categoryService.delete(userId, id);
    }
}
