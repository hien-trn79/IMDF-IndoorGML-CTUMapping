package com.example.backend_imdf_ctu.repository;

import com.example.backend_imdf_ctu.entity.GridLine;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GridLineRepository extends JpaRepository<GridLine, Integer> {

    @Query("SELECT g FROM GridLine g JOIN FETCH g.indoorRoute r JOIN FETCH r.level WHERE r.level.id = :levelId")
    List<GridLine> findAllByIndoorRouteLevelId(@Param("levelId") Integer levelId);
}
